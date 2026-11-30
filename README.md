# NEXUS 24/7 OS — 零 API 金鑰模組化 10 AI 自主作業系統

純黑背景（`#000000`）＋純白主色（`#FFFFFF`）旗艦單色架構，**免填任何 API Key**，開箱直接透過瀏覽器 **WebGPU（WebLLM）＋ WASM CPU（Transformers.js）** 雙層零成本開源 AI 引擎運作，並內建 Claude 級即時互動成品窗格（Artifacts）、零假資料 AI 內部金庫、電腦本機資料夾直寫與 Windows `.exe` 打包套件。

## 專案模組架構（33 個真實模組檔案）
- `index.html` — 語意化入口，載入所有原生 ES 模組（免編譯、Vercel 3 秒部署）
- `src/styles/` — `tokens.css` / `components.css` / `print.css`
- `src/core/` — `state.js` / `security.js` / `utils.js` / `voice.js`
- `src/agents/` — `registry.js` (10 位專長 AI) / `prompt-builder.js` / `orchestrator.js`
- `src/engines/` — `zero-key-webgpu.js` / `zero-key-wasm.js` / `router.js`
- `src/modules/` — `chat-ui.js` / `vault-ui.js` / `code-ui.js` / `studio-ui.js` / `settings-ui.js`
- `public/` — PWA `manifest.json` / `icon.svg` / `sw.js`
- `api/` — 選填 Vercel Serverless 端點（`chat.js` / `auth.js` / `sync.js` / `vault-webhook.js`）
- `worker/` — 24/7 Docker + BullMQ 背景執行器
- `desktop-exe/` — Windows 電腦版 `.exe` Electron 一鍵打包套件
