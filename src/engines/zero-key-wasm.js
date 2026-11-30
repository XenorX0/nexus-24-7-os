let generator = null;
let loadedWasmModel = null;

export async function runWasmCPU(modelId, prompt, maxTokens, onProgress, onChunk) {
  if (!generator || loadedWasmModel !== modelId) {
    onProgress(`此裝置自動啟用 $0 WASM CPU 開源模型（免 API Key，首次快取中）...`);
    const { pipeline, env } = await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.4.0');
    env.allowLocalModels = false;
    generator = await pipeline('text-generation', modelId, {
      dtype: 'q4',
      progress_callback: (p) => {
        if (p && typeof p.progress === 'number') {
          onProgress(`載入 $0 CPU AI (${Math.round(p.progress)}%)...`);
        }
      }
    });
    loadedWasmModel = modelId;
  }
  onProgress('$0 本機 CPU AI 思考生成中...');
  const out = await generator(
    [{ role: 'user', content: prompt }],
    { max_new_tokens: Math.min(180, maxTokens), temperature: 0.6, do_sample: true }
  );
  const generated = out?.[0]?.generated_text;
  const text = Array.isArray(generated) ? (generated[generated.length - 1]?.content || '') : String(generated || '');
  onChunk(text);
  return { text, tokens: Math.max(1, Math.round(text.length / 2)), provider: 'WASM-CPU ($0)' };
}
