# 部署與 Windows `.exe` 建置指南

## 網頁版（GitHub + Vercel）
1. 解壓縮後將所有資料夾與檔案上傳至 `https://github.com/XenorX0/nexus-24-7-os`。
2. Vercel 會自動在 3 秒內完成靜態與 Serverless 部署，完全不需要填任何 API Key。

## Windows 電腦版（`.exe`）
1. 進入 `desktop-exe/` 資料夾。
2. 雙擊執行 `build-exe.bat`（需已安裝 Node.js 20+），即可在 `desktop-exe/dist/` 產出專屬 `.exe` 安裝檔。
