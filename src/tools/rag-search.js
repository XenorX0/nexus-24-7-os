function tokenizeMixed(text) {
  const clean = String(text || '').toLowerCase();
  const tokens = [];
  // English / alphanumeric words
  const words = clean.match(/[a-z0-9_.-]{2,}/g) || [];
  tokens.push(...words);
  // CJK unigrams & bigrams for accurate Traditional Chinese retrieval
  const cjkRuns = clean.match(/[\u4e00-\u9fff]+/g) || [];
  for (const run of cjkRuns) {
    for (let i = 0; i < run.length; i++) {
      tokens.push(run[i]);
      if (i + 1 < run.length) tokens.push(run.slice(i, i + 2));
    }
  }
  return tokens;
}

export function chunkDocument(name, content, chunkSize = 460, overlap = 80) {
  const text = String(content || '').trim();
  if (!text) return [];
  const chunks = [];
  const step = Math.max(120, chunkSize - overlap);
  for (let i = 0; i < text.length; i += step) {
    const slice = text.slice(i, i + chunkSize).trim();
    if (slice) {
      chunks.push({
        id: `${name}#${chunks.length + 1}`,
        name,
        text: slice,
        tokens: tokenizeMixed(slice)
      });
    }
    if (i + chunkSize >= text.length) break;
  }
  return chunks;
}

export function searchTopChunks(ragDocs, query, topK = 4) {
  const qTokens = tokenizeMixed(query);
  if (!qTokens.length || !Array.isArray(ragDocs) || !ragDocs.length) return [];

  const allChunks = [];
  for (const doc of ragDocs) {
    const chunks = Array.isArray(doc.chunks) && doc.chunks.length
      ? doc.chunks
      : chunkDocument(doc.name || 'doc', doc.content || '');
    for (const c of chunks) {
      allChunks.push({
        name: c.name || doc.name || 'doc',
        text: c.text || '',
        tokens: Array.isArray(c.tokens) ? c.tokens : tokenizeMixed(c.text || '')
      });
    }
  }
  if (!allChunks.length) return [];

  const avgLen = allChunks.reduce((sum, c) => sum + c.tokens.length, 0) / allChunks.length || 1;
  const N = allChunks.length;
  const df = new Map();
  for (const qt of new Set(qTokens)) {
    let count = 0;
    for (const c of allChunks) if (c.tokens.includes(qt)) count++;
    df.set(qt, count);
  }

  const k1 = 1.5;
  const b = 0.75;
  const scored = allChunks.map(chunk => {
    const tfMap = new Map();
    for (const t of chunk.tokens) tfMap.set(t, (tfMap.get(t) || 0) + 1);
    let score = 0;
    for (const qt of qTokens) {
      const tf = tfMap.get(qt) || 0;
      if (!tf) continue;
      const docFreq = df.get(qt) || 0;
      const idf = Math.log(1 + (N - docFreq + 0.5) / (docFreq + 0.5));
      const denom = tf + k1 * (1 - b + b * (chunk.tokens.length / avgLen));
      score += idf * ((tf * (k1 + 1)) / denom);
    }
    return { name: chunk.name, text: chunk.text, score: Number(score.toFixed(3)) };
  });

  return scored
    .filter(c => c.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);
}
