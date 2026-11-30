import { state } from '../core/state.js';
import { supportsWebGPU, streamWebGPU } from './zero-key-webgpu.js';
import { runWasmCPU } from './zero-key-wasm.js';

let ollamaAvailableCache = null;
let ollamaCheckedAt = 0;

async function tryLocalOllama(prompt, temp, maxTokens, onProgress, onChunk) {
  const now = Date.now();
  if (ollamaAvailableCache === false && now - ollamaCheckedAt < 30000) return null;
  try {
    const ctrl = new AbortController();
    const probeTimer = setTimeout(() => ctrl.abort(), 550);
    const res = await fetch('http://127.0.0.1:11434/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: ctrl.signal,
      body: JSON.stringify({
        model: state.ollamaModel || 'qwen2.5:7b',
        prompt,
        stream: true,
        options: { temperature: temp, num_predict: maxTokens }
      })
    });
    clearTimeout(probeTimer);
    if (!res.ok || !res.body) {
      ollamaAvailableCache = false;
      ollamaCheckedAt = now;
      return null;
    }
    ollamaAvailableCache = true;
    ollamaCheckedAt = now;
    onProgress?.('本機 Ollama 極速推論中...');
    const reader = res.body.getReader();
    const dec = new TextDecoder();
    let full = '';
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      const lines = dec.decode(value, { stream: true }).split('\n').filter(Boolean);
      for (const line of lines) {
        try {
          const obj = JSON.parse(line);
          if (obj.response) {
            full += obj.response;
            onChunk?.(full);
          }
        } catch {}
      }
    }
    return { text: full.trim(), provider: '$0 Ollama Local', tokens: Math.max(1, Math.round(full.length / 2.2)) };
  } catch {
    ollamaAvailableCache = false;
    ollamaCheckedAt = now;
    return null;
  }
}

export async function generateZeroKeyReply(prompt, temp, onProgress, onChunk) {
  const maxTokens = state.depth === 'fast' ? 180 : state.depth === 'deep' ? 680 : 340;

  // Layer 1: Local PC Ollama (Zero-Key, 60-120 tok/s if running on desktop/.exe)
  const localRes = await tryLocalOllama(prompt, temp, maxTokens, onProgress, onChunk);
  if (localRes && localRes.text) return localRes;

  // Layer 2: Zero-Key Browser WebGPU (WebLLM)
  if (supportsWebGPU()) {
    try {
      return await streamWebGPU(state.webgpuModel, prompt, temp, maxTokens, onProgress, onChunk);
    } catch {
      // Automatic fallback to WASM CPU below
    }
  }

  // Layer 3: Zero-Key WASM CPU (Transformers.js — works on iPhone & any device without WebGPU)
  const wasmRes = await runWasmCPU(state.wasmModel, prompt, maxTokens, onProgress, onChunk);
  return { ...wasmRes, fallback: supportsWebGPU() };
}
