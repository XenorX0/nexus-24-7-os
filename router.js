import { state } from '../core/state.js';
import { supportsWebGPU, streamWebGPU } from './zero-key-webgpu.js';
import { runWasmCPU } from './zero-key-wasm.js';

export async function generateZeroKeyReply(prompt, temp, onProgress, onChunk) {
  const maxTokens = state.depth === 'fast' ? 160 : state.depth === 'deep' ? 520 : 280;
  // Layer 1: Zero-Key WebGPU (Fastest on PC / Modern Safari / Windows .exe)
  if (supportsWebGPU()) {
    try {
      return await streamWebGPU(state.webgpuModel, prompt, temp, maxTokens, onProgress, onChunk);
    } catch (_) {
      // Automatically fall through to WASM CPU engine if GPU shader/memory unsupported!
    }
  }
  // Layer 2: Zero-Key WASM CPU (Works without WebGPU & without ANY API Key!)
  return await runWasmCPU(state.wasmModel, prompt, maxTokens, onProgress, onChunk);
}
