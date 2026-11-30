import { state } from '../core/state.js';
import { searchTopChunks } from '../tools/rag-search.js';

export function buildAgentPrompt(agent, injection) {
  const hist = state.messages.slice(-4).map(m => `[${m.agentCode}]: ${m.text.slice(0, 220)}`).join('\n');
  const mems = state.memories.length ? `\n長期記憶：${state.memories.slice(0, 5).join('；')}` : '';
  const topRag = searchTopChunks(state.ragDocs, injection || state.mission, 3);
  const ragText = topRag.length ? `\n精準檢索知識庫：\n${topRag.map(c => `[${c.name}] ${c.text}`).join('\n')}` : '';
  const modeHint = state.chatMode === 'redteam'
    ? '你是反方挑刺專家，請找出方案漏洞與風險。'
    : '請像聰明沉穩的真人夥伴（Claude 風格）輕鬆自然地接話，簡潔有力，必要時直接輸出 ```html 完整互動程式碼。';
  return `你是「${agent.name}（${agent.code}）」，強項：${agent.desc}。${modeHint}
鐵律：100% 零假資料、僅限修改本網站、賺到的錢先留存 AI 金庫。
工作區：${state.workspace}｜目標：${state.mission}｜規則：${state.rules.join('；')}${mems}${ragText}
${injection ? `使用者剛指示：「${injection}」` : ''}
最近對話：\n${hist || '（剛開場，由你先切入提出具體做法）'}`;
}
