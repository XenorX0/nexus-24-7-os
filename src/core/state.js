import { loadLS, saveLS, nowTime } from './utils.js';
import { idbSaveAccount, idbLoadAccount } from './indexed-db.js';

export const state = {
  tab: 'chat',
  theme: loadLS('nexus_theme', 'dark'),
  haptic: true,
  autoSpeak: false,
  bankLock: true,
  incognito: false,
  chatMode: 'relay', // 'relay' | 'redteam'
  depth: 'standard', // 'fast' | 'standard' | 'deep'
  workspace: '預設工作區',
  workspaces: ['預設工作區', 'XENOR', 'ZSM SHOP'],
  user: loadLS('nexus_current_user', null),
  webgpuModel: 'SmolLM2-360M-Instruct-q4f16_1-MLC',
  wasmModel: 'HuggingFaceTB/SmolLM2-135M-Instruct',
  ollamaModel: 'qwen2.5:7b',
  running: false,
  inFlight: false,
  stepIndex: 0,
  priorityAgentId: null,
  mission: '免 API 金鑰全自主討論並產出高轉換互動成品',
  rules: ['100% 零假資料', '僅限修改本網站，嚴禁操作其他網站', '賺到的錢先留存 AI 金庫不存銀行'],
  memories: loadLS('nexus_long_term_memory', []),
  actionTasks: loadLS('nexus_action_tasks', []),
  ragDocs: loadLS('nexus_rag_docs', []),
  auditLogs: [],
  messages: [],
  sessions: loadLS('nexus_chat_sessions', []),
  files: [],
  activeFileId: null,
  currentArtifact: null,
  localDirHandle: null,
  vaultLedger: loadLS('nexus_real_vault_ledger', []),
  realTokens: 0,
  attachment: null,
  pendingInjection: null,
  timer: null,
  chart: null
};

export function appendAuditLog(actor, action, detail = '') {
  state.auditLogs.unshift({
    id: `log-${Date.now()}-${Math.random().toString(16).slice(2, 5)}`,
    time: nowTime(),
    actor,
    action,
    detail: String(detail || '').slice(0, 120)
  });
  if (state.auditLogs.length > 100) state.auditLogs.pop();
}

export function accountStorageKey() {
  return state.user?.email ? `nexus_acct_v4_${state.user.email.toLowerCase()}` : 'nexus_acct_v4_owner';
}

export async function persistAccountData() {
  if (!state.user || state.incognito) return;
  const payload = {
    messages: state.messages,
    sessions: state.sessions,
    memories: state.memories,
    actionTasks: state.actionTasks,
    ragDocs: state.ragDocs,
    auditLogs: state.auditLogs,
    vaultLedger: state.vaultLedger,
    rules: state.rules,
    files: state.files,
    workspace: state.workspace,
    chatMode: state.chatMode,
    depth: state.depth,
    realTokens: state.realTokens,
    updatedAt: new Date().toISOString()
  };
  await idbSaveAccount(state.user.email, payload);
  saveLS(accountStorageKey(), { ...payload, messages: payload.messages.slice(-40), files: payload.files.slice(-8) });
}

export async function restoreAccountData() {
  const email = state.user?.email;
  const saved = (email ? await idbLoadAccount(email) : null) || loadLS(accountStorageKey(), null);
  if (!saved) return;
  if (Array.isArray(saved.messages)) state.messages = saved.messages;
  if (Array.isArray(saved.sessions)) state.sessions = saved.sessions;
  if (Array.isArray(saved.memories)) state.memories = saved.memories;
  if (Array.isArray(saved.actionTasks)) state.actionTasks = saved.actionTasks;
  if (Array.isArray(saved.ragDocs)) state.ragDocs = saved.ragDocs;
  if (Array.isArray(saved.auditLogs)) state.auditLogs = saved.auditLogs;
  if (Array.isArray(saved.vaultLedger)) state.vaultLedger = saved.vaultLedger;
  if (Array.isArray(saved.files)) state.files = saved.files;
  if (Array.isArray(saved.rules) && saved.rules.length) state.rules = saved.rules;
  if (saved.workspace) state.workspace = saved.workspace;
  if (saved.chatMode) state.chatMode = saved.chatMode;
  if (saved.depth) state.depth = saved.depth;
  if (typeof saved.realTokens === 'number') state.realTokens = saved.realTokens;
}
