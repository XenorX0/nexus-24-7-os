function tokenize(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fff]+/g, ' ')
    .split(/\s+/)
    .filter(w => w.length >= 2);
}

export function chunkDocument(name, content, chunkSize = 360) {
  const clean = String(content || '').trim();
  const chunks = [];
  for (let i = 0; i < clean.length; i += chunkSize) {
    chunks.push({ name, text: clean.slice(i, i + chunkSize) });
  }
  return chunks;
}

export function searchTopChunks(docs, query, topK = 3) {
  if (!Array.isArray(docs) || !docs.length) return [];
  const qTokens = tokenize(query);
  if (!qTokens.length) return docs.slice(0, topK).map(d => ({ name: d.name, text: d.content.slice(0, 320), score: 1 }));

  const allChunks = docs.flatMap(d => chunkDocument(d.name, d.content));
  const scored = allChunks.map(ch => {
    const low = ch.text.toLowerCase();
    let score = 0;
    for (const qt of qTokens) {
      if (low.includes(qt)) score += 2;
    }
    return { ...ch, score };
  }).filter(x => x.score > 0);

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, topK);
}
