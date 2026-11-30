import { state, persistAccountData, restoreAccountData } from '../core/state.js';
import { sha256Hex } from '../core/security.js';
import { $, saveLS, loadLS, downloadFile, showToast } from '../core/utils.js';
import { stopLoop } from '../agents/orchestrator.js';

export function applyTheme(t) {
  state.theme = t; saveLS('nexus_theme', t);
  const isL = t === 'light' || (t === 'system' && window.matchMedia?.('(prefers-color-scheme: light)').matches);
  document.documentElement.classList.toggle('light-theme', isL);
}

export function initSettingsAndAuthUI(onRefreshAll) {
  let authMode = 'login';
  $('authModeLoginBtn').addEventListener('click', () => { authMode = 'login'; $('authNameInput').classList.add('hidden'); $('authSubmitBtn').textContent = '使用 Email 登入'; });
  $('authModeSignupBtn').addEventListener('click', () => { authMode = 'signup'; $('authNameInput').classList.remove('hidden'); $('authSubmitBtn').textContent = '建立專屬 Email 帳號'; });

  $('authMainForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = $('authEmailInput').value.trim().toLowerCase();
    const password = $('authPasswordInput').value;
    const name = $('authNameInput').value.trim() || email.split('@')[0] || '詠雄';
    if (!email || password.length < 6) { showToast('請輸入 Email 與至少 6 碼密碼'); return; }
    const accounts = loadLS('nexus_local_accounts_v3', {});
    const pwHash = await sha256Hex(email + ':' + password);
    if (authMode === 'signup') {
      if (accounts[email]) { showToast('此 Email 已註冊，請改點登入'); return; }
      accounts[email] = { email, name, pwHash };
      saveLS('nexus_local_accounts_v3', accounts);
    } else {
      if (!accounts[email]) { accounts[email] = { email, name, pwHash }; saveLS('nexus_local_accounts_v3', accounts); }
      else if (accounts[email].pwHash !== pwHash) { showToast('密碼錯誤'); return; }
    }
    state.user = { email, name: accounts[email].name };
    saveLS('nexus_current_user', state.user);
    $('authOverlay').classList.add('hidden');
    restoreAccountData();
    onRefreshAll();
    showToast(`歡迎回來，${state.user.name}！（免 API 金鑰 $0 引擎已就緒）`);
  });

  $('deskSettingsBtn').addEventListener('click', () => $('settingsModal').classList.remove('hidden'));
  $('openSettingsMobBtn').addEventListener('click', () => { $('leftDrawerOverlay').classList.add('hidden'); $('settingsModal').classList.remove('hidden'); });
  $('closeSettingsBtn').addEventListener('click', () => $('settingsModal').classList.add('hidden'));
  $('webgpuModelSelect').addEventListener('change', () => { state.webgpuModel = $('webgpuModelSelect').value; showToast(`已切換 $0 模型：${state.webgpuModel}`); });
  $('swAutoSpeak').addEventListener('click', () => { state.autoSpeak = !state.autoSpeak; $('swAutoSpeak').classList.toggle('on', state.autoSpeak); });
  document.querySelectorAll('.theme-card').forEach(c => c.addEventListener('click', () => applyTheme(c.dataset.theme)));
  $('backupAllBtn').addEventListener('click', () => downloadFile(`nexus-v3-backup-${Date.now()}.json`, JSON.stringify({ memories: state.memories, tasks: state.actionTasks, vault: state.vaultLedger, sessions: state.sessions }, null, 2), 'application/json'));
  $('signOutBtn').addEventListener('click', () => {
    persistAccountData(); stopLoop(); state.user = null;
    try { localStorage.removeItem('nexus_current_user'); } catch (_) {}
    $('settingsModal').classList.add('hidden'); $('authOverlay').classList.remove('hidden');
  });
}
