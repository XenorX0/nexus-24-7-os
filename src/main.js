import { state, restoreAccountData } from './core/state.js';
import { AGENTS } from './agents/registry.js';
import { $ } from './core/utils.js';
import { bindOrchestratorHooks, stopLoop } from './agents/orchestrator.js';
import { renderChat, openArtifact, initChatUI } from './modules/chat-ui.js';
import { renderVault, initVaultUI } from './modules/vault-ui.js';
import { renderCodeTab, initCodeUI } from './modules/code-ui.js';
import { initStudioUI } from './modules/studio-ui.js';
import { applyTheme, initSettingsAndAuthUI } from './modules/settings-ui.js';
import { supportsWebGPU } from './engines/zero-key-webgpu.js';

function switchTab(t) {
  state.tab = t;
  document.querySelectorAll('.tab-view').forEach(v => {
    const act = v.id === `view-${t}`;
    v.classList.toggle('hidden', !act);
    if (t === 'chat') v.classList.toggle('flex', act);
  });
  document.querySelectorAll('.dock-btn').forEach(b => {
    b.className = b.dataset.tab === t
      ? 'dock-btn py-2 rounded-full btn-mono-primary flex flex-col items-center justify-center'
      : 'dock-btn py-2 rounded-full opacity-65 flex flex-col items-center justify-center';
  });
  document.querySelectorAll('.desk-nav-btn').forEach(b => {
    b.className = b.dataset.tab === t
      ? 'desk-nav-btn w-full px-3 py-2.5 rounded-xl btn-mono-primary text-xs font-bold flex items-center gap-2.5'
      : 'desk-nav-btn w-full px-3 py-2.5 rounded-xl hover:bg-white/10 opacity-75 text-xs font-medium flex items-center gap-2.5';
  });
  if (t === 'vault') renderVault();
}

function renderHeader(speaking) {
  const modeTag = supportsWebGPU() ? '$0 WebGPU' : '$0 WASM CPU';
  $('headerTitleText').textContent = state.running
    ? `${speaking || '10 AI'} 運行中 · ${modeTag}`
    : `NEXUS 24/7 · 免金鑰 ${modeTag}`;
  $('statusDot').className = state.running
    ? 'w-2 h-2 rounded-full bg-white shrink-0'
    : 'w-2 h-2 rounded-full bg-white/35 shrink-0';
  $('runningControlBar').classList.toggle('hidden', !state.running);
  $('liveThinkingRow').classList.toggle('hidden', !state.running);
  $('activeCountPill').textContent = String(Object.values(AGENTS).filter(a => a.enabled).length);
  const name = state.user?.name || '詠雄';
  const h = new Date().getHours();
  $('greetingText').textContent = `${h < 12 ? '早安' : h < 18 ? '午安' : '晚安'}，${name}`;
  $('deskOwnerName').textContent = state.user ? `${name} (${state.user.email})` : '詠雄 · 專屬主控';
}

function renderAll() {
  renderHeader();
  renderChat();
  renderVault();
  renderCodeTab();
  $('deskMemCount').textContent = String(state.memories.length);
  $('deskTaskCount').textContent = String(state.actionTasks.length);
  if (window.lucide) window.lucide.createIcons();
}

async function bootstrap() {
  bindOrchestratorHooks({ renderChat, renderHeader, renderCode: renderCodeTab, renderVault, openArtifact });

  document.querySelectorAll('.dock-btn, .desk-nav-btn').forEach(b => b.addEventListener('click', () => switchTab(b.dataset.tab)));
  $('openDrawerBtn').addEventListener('click', () => $('leftDrawerOverlay').classList.remove('hidden'));
  $('closeDrawerBtn').addEventListener('click', () => $('leftDrawerOverlay').classList.add('hidden'));
  $('drawerBackdrop').addEventListener('click', () => $('leftDrawerOverlay').classList.add('hidden'));
  $('deskNewChatBtn').addEventListener('click', () => { stopLoop(); state.messages = []; renderChat(); switchTab('chat'); });
  $('mobNewChatBtn').addEventListener('click', () => {
    stopLoop();
    state.messages = [];
    renderChat();
    $('leftDrawerOverlay').classList.add('hidden');
    switchTab('chat');
  });

  initChatUI(renderAll);
  initVaultUI();
  initCodeUI();
  initStudioUI();
  initSettingsAndAuthUI(renderAll);

  applyTheme(state.theme);
  if (state.user) await restoreAccountData();
  else $('authOverlay').classList.remove('hidden');
  renderAll();
}

bootstrap();
