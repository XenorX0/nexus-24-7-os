# NEXUS 24/7 系統架構說明

## 1. 零 API 金鑰雙層推理路由 (`src/engines/router.js`)
1. **第一層（WebGPU GPU 加速）**：偵測 `navigator.gpu`，自動透過 `@mlc-ai/web-llm` 在使用者顯卡上執行開源模型（`SmolLM2-360M` / `Qwen2.5-1.5B`），$0 成本、0 限流。
2. **第二層（WASM CPU 通用備援）**：若手機或裝置不支援 WebGPU，自動降級至 `@huggingface/transformers` WASM/ONNX 引擎，在瀏覽器 CPU 上執行輕量開源模型，依然 **0 API Key、$0 費用**。

## 2. 安全邊界 (`src/core/security.js`)
- 嚴格本網域鎖定（`THIS SITE ONLY`）：攔截任何試圖修改外部網站或注入非法腳本的操作。
- 零假資料鐵律：AI 金庫、Token 統計與帳本皆從 `$0.00 / 0` 起算。
