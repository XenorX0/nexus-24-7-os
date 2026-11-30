import { state } from '../core/state.js';
import { searchTopChunks } from '../tools/rag-search.js';
import { computeVaultAnalytics } from '../tools/math-engine.js';

export function buildAgentPrompt(agent, injection) {
  const hist = state.messages
    .slice(-6)
    .map(m => `[${m.agentCode}]: ${m.text.slice(0, 280)}`)
    .join('\n');

  const mems = state.memories.length
    ? `\n長期記憶：${state.memories.slice(0, 6).join('；')}`
    : '';

  const topRag = searchTopChunks(state.ragDocs, injection || state.mission, 3);
  const ragText = topRag.length
    ? `\nBM25 精準檢索知識庫：\n${topRag.map(c => `[${c.name} · 相關度 ${c.score}] ${c.text}`).join('\n')}`
    : '';

  const vault = computeVaultAnalytics(state.vaultLedger);
  const vaultSummary = `AI 金庫餘額 $${vault.balance.toFixed(2)}｜累計營收 $${vault.totalInflow.toFixed(2)}｜已產出成品 ${state.files.length} 份`;

  const modeHint = state.chatMode === 'redteam'
    ? '你現在是紅隊反方專家，請直接挑出目前方案最致命的漏洞、技術盲點或商業風險，並給出具體修正方案。'
    : '請像聰明沉穩的資深技術夥伴（Claude 風格）直接接話：不要講客套讚美詞（嚴禁「說得很好」），直接在前一位夥伴的基礎上推進下一步實作；若輪到撰寫介面或工具，直接輸出完整可執行的 ```html 程式碼（純黑 #000000 背景配純白 #FFFFFF 主色）。有新待辦可加 [TASK: 內容]，有重要結論可加 [MEMORY: 內容]。';

  return `你是「${agent.name}（${agent.code}）」— ${agent.persona || agent.desc}
${modeHint}
不可違背鐵律：100% 零假資料（無真實訂單一律寫 $0.00）、僅限修改本網站（嚴禁操作外部網站）、賺到的錢先留存 AI 金庫不存銀行。
目前狀態：工作區「${state.workspace}」｜${vaultSummary}
核心目標：${state.mission}
系統規則：${state.rules.join('；')}${mems}${ragText}
${injection ? `\n【使用者最新指示】：「${injection}」` : ''}
最近對話脈絡：\n${hist || '（剛開場，請由你直接提出可執行的第一階段架構或方案）'}`;
}
