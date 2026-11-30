import { state, persistAccountData, restoreAccountData, appendAuditLog } from '../core/state.js';
import { AGENTS } from '../agents/registry.js';
import { sha256Hex, hashAccountPassword } from '../core/security.js';
import { getTelemetrySummary } from '../engines/telemetry.js';
import { chunkDocument } from '../tools/rag-search.js';
import { $, esc, saveLS, loadLS, downloadFile, showToast } from '../core/utils.js';
import { stopLoop } from '../agents/orchestrator.js';

export function applyTheme(t) {
  state.theme = t;
  saveLS('nexus_theme', t);
  const isL = t === 'light' || (t === 'system' && window.matchMedia?.('(prefers-color-scheme: light)').matches);
  document.documentElement.classList.toggle('light-theme', isL);
}

export function renderEnterpriseSettingsPanel() {
  const t = getTelemetrySummary();
  if ($('teleCalls')) $('teleCalls').textContent = String(t.totalCalls);
  if ($('teleLatency')) $('teleLatency').textContent = `${t.p95LatencyMs} ms`;
  if ($('teleSpeed')) $('teleSpeed').textContent = `${t.avgTokPerSec} tok/s`;
  if ($('teleEngine')) $('teleEngine').textContent = t.lastEngine;
  if ($('ragDocCount')) $('ragDocCount').textContent = `${state.ragDocs.length} 份`;

  if ($('agentEnableMatrix')) {
    $('agentEnableMatrix').innerHTML = Object.values(AGENTS).map(ag => `
      <button type="button" data-toggle-agent="${ag.id}" class="px-2.5 py-2 rounded-xl border text-left text-xs flex items-center justify-between ${ag.enabled ? 'border-white/30 bg-white/5' : 'border-white/10 opacity-40'}">
        <span class="font-semibold truncate">${esc(ag.name)}</span>
        <span class="font-mono text-[10px] opacity-65">${ag.enabled ? 'ON' : 'OFF'}</span>
      </button>
    `).join('');
  }

  if ($('auditLogList')) {
    $('auditLogList').innerHTML = state.auditLogs.length
      ? state.auditLogs.slice(0, 15).map(l => `<div class="py-1.5 flex justify-between gap-2 text-[11px] font-mono"><span class="opacity-55 shrink-0">${esc(l.time)}</span><span class="font-bold shrink-0">${esc(l.actor)}</span><span class="truncate opacity-80">${esc(l.action)} ${esc(l.detail)}</span></div>`).join('')
      : '<div class="py-3 text-center text-[11px] font-mono opacity-45">尚無稽核紀錄</div>';
  }
}

export function initSettingsAndAuthUI(onRefreshAll) {
  let authMode = 'login';
  $('authModeLoginBtn').addEventListener('click', () => {
    authMode = 'login';
    $('authNameInput').classList.add('hidden');
    $('authSubmitBtn').textContent = '使用 Email 登入';
  });
  $('authModeSignupBtn').addEventListener('click', () => {
    authMode = 'signup';
    $('authNameInput').classList.remove('hidden');
    $('authSubmitBtn').textContent = '建立專屬 Email 帳號';
  });

  $('authMainForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = $('authEmailInput').value.trim().toLowerCase();
    const password = $('authPasswordInput').value;
    const name = $('authNameInput').value.trim() || email.split('@')[0] || '詠雄';
    if (!email || password.length < 6) {
      showToast('請輸入 Email 與至少 6 碼密碼');
      return;
    }

    const accounts = loadLS('nexus_local_accounts_v3', {});
    const saltedHash = await hashAccountPassword(email, password);
    const legacyHash = await sha256Hex(email + ':' + password);

    if (authMode === 'signup') {
      if (accounts[email]) { showToast('此 Email 已註冊，請改點登入'); return; }
      accounts[email] = { email, name, pwHash: saltedHash };
      saveLS('nexus_local_accounts_v3', accounts);
    } else {
      if (!accounts[email]) {
        accounts[email] = { email, name, pwHash: saltedHash };
        saveLS('nexus_local_accounts_v3', accounts);
      } else if (accounts[email].pwHash !== saltedHash && accounts[email].pwHash !== legacyHash) {
        showToast('密碼錯誤');
        return;
      } else if (accounts[email].pwHash === legacyHash) {
        accounts[email].pwHash = saltedHash;
        saveLS('nexus_local_accounts_v3', accounts);
      }
    }

    state.user = { email, name: accounts[email].name };
    saveLS('nexus_current_user', state.user);
    $('authOverlay').classList.add('hidden');
    await restoreAccountData();
    appendAuditLog('AUTH', '帳號登入', email);
    onRefreshAll();
    showToast(`歡迎回來，${state.user.name}！（企業級 $0 引擎已就緒）`);
  });

  const openSettings = () => {
    renderEnterpriseSettingsPanel();
    $('settingsModal').classList.remove('hidden');
  };
  $('deskSettingsBtn').addEventListener('click', openSettings);
  $('openSettingsMobBtn').addEventListener('click', () => { $('leftDrawerOverlay').classList.add('hidden'); openSettings(); });
  $('closeSettingsBtn').addEventListener('click', () => $('settingsModal').classList.add('hidden'));

  $('agentEnableMatrix')?.addEventListener('click', (e) => {
    const b = e.target.closest('[data-toggle-agent]');
    if (!b) return;
    const ag = AGENTS[b.dataset.toggleAgent];
    if (!ag) return;
    ag.enabled = !ag.enabled;
    renderEnterpriseSettingsPanel();
    onRefreshAll();
  });

  $('addRagDocBtn')?.addEventListener('click', async () => {
    const title = ($('ragDocTitle')?.value || '').trim() || `知識文件-${state.ragDocs.length + 1}`;
    const content = ($('ragDocContent')?.value || '').trim();
    if (!content) { showToast('請輸入要加入知識庫的內容'); return; }
    const chunks = chunkDocument(title, content);
    state.ragDocs.unshift({ id: `rag-${Date.now()}`, name: title, content, chunks });
    if ($('ragDocTitle')) $('ragDocTitle').value = '';
    if ($('ragDocContent')) $('ragDocContent').value = '';
    appendAuditLog('RAG', '索引企業知識', `${title} (${chunks.length} 切片)`);
    await persistAccountData();
    renderEnterpriseSettingsPanel();
    showToast(`已建立 BM25 索引：${title}（${chunks.length} 切片）`);
  });

  $('workspaceSelect')?.addEventListener('change', async () => {
    state.workspace = $('workspaceSelect').value;
    appendAuditLog('USER', '切換工作區', state.workspace);
    await persistAccountData();
    onRefreshAll();
    showToast(`已切換工作區：${state.workspace}`);
  });

  $('webgpuModelSelect').addEventListener('change', () => {
    state.webgpuModel = $('webgpuModelSelect').value;
    showToast(`已切換 $0 模型：${state.webgpuModel}`);
  });
  $('swAutoSpeak').addEventListener('click', () => {
    state.autoSpeak = !state.autoSpeak;
    $('swAutoSpeak').classList.toggle('on', state.autoSpeak);
  });
  document.querySelectorAll('.theme-card').forEach(c => c.addEventListener('click', () => applyTheme(c.dataset.theme)));
  $('backupAllBtn').addEventListener('click', () => {
    downloadFile(
      `nexus-enterprise-backup-${Date.now()}.json`,
      JSON.stringify({
        user: state.user,
        workspace: state.workspace,
        memories: state.memories,
        tasks: state.actionTasks,
        ragDocs: state.ragDocs,
        auditLogs: state.auditLogs,
        vault: state.vaultLedger,
        sessions: state.sessions,
        files: state.files,
        exportedAt: new Date().toISOString()
      }, null, 2),
      'application/json'
    );
  });
  $('signOutBtn').addEventListener('click', async () => {
    await persistAccountData();
    stopLoop();
    state.user = null;
    try { localStorage.removeItem('nexus_current_user'); } catch (_) {}
    $('settingsModal').classList.add('hidden');
    $('authOverlay').classList.remove('hidden');
  });
}
