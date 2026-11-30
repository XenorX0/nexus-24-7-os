let engine = null;
let loadedModel = null;

export function supportsWebGPU() {
  return typeof navigator !== 'undefined' && 'gpu' in navigator;
}

export async function streamWebGPU(modelId, prompt, temp, maxTokens, onProgress, onChunk) {
  if (!supportsWebGPU()) throw new Error('WebGPU unavailable on this browser');
  if (!engine || loadedModel !== modelId) {
    onProgress(`首次下載 $0 開源 GPU 模型 ${modelId}（免 API Key，僅下載一次）...`);
    const webllm = await import('https://esm.run/@mlc-ai/web-llm');
    engine = await webllm.CreateMLCEngine(modelId, {
      initProgressCallback: (r) => {
        const pct = Math.round((r.progress || 0) * 100);
        onProgress(`載入 $0 GPU AI (${pct}%)：${r.text || ''}`);
      }
    });
    loadedModel = modelId;
  }
  const stream = await engine.chat.completions.create({
    messages: [
      { role: 'system', content: '你是專業、自然、像真人夥伴一樣的繁體中文 AI 專家，絕不編造假數據。' },
      { role: 'user', content: prompt }
    ],
    temperature: temp,
    max_tokens: maxTokens,
    stream: true
  });
  let full = '';
  for await (const ch of stream) {
    const d = ch?.choices?.[0]?.delta?.content || '';
    if (d) { full += d; onChunk(full); }
  }
  return { text: full, tokens: Math.max(1, Math.round(full.length / 2)), provider: 'WEBGPU ($0)' };
}
