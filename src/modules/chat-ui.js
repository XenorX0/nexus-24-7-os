import { state, persistAccountData, appendAuditLog } from '../core/state.js';
import { AGENTS } from '../agents/registry.js';
import { $, esc, nowTime, renderMarkdown, copyText, downloadFile, showToast } from '../core/utils.js';
import { speakText, startVoiceRecognition } from '../core/voice.js';
import { startLoop, stopLoop } from '../agents/orchestrator.js';

export function openArtifact(art) {
  if (!art) return;
  state.currentArtifact = art;
  $('artifactTitle').textContent = art.title;
  $('artifactSub').textContent = `${art.lang.toUpperCase()} · ${art.code.length} 字元`;
  $('artifactCodePre').textContent = art.code;
  if (art.lang === 'html' || art.lang === 'svg') {
    $('artifactFrame').srcdoc = art.lang === 'svg'
      ? `<body style="margin:0;background:#000;display:flex;align-items:center;justify-content:center;height:100vh;">${art.code}</body>`
      : art.code;
    $('artifactFrame').classList.remove('hidden');
    $('artifactCodePre').classList.add('hidden');
  } else {
    $('artifactFrame').classList.add('hidden');
    $('artifactCodePre').classList.remove('hidden');
  }
  $('artifactPane').classList.remove('hidden');
  $('artifactPane').classList.add('flex');
}

export function renderSessions() {
  const html = state.sessions.length
    ? state.sessions.slice(0, 12).map(s => `<button type="button" data-load-sess="${s.id}" class="w-full text-left px-2.5 py-2 rounded-xl hover:bg-white/10 text-xs truncate opacity-75">${esc(s.title || '未命名對話')}</button>`).join('')
    : '<div class="px-2.5 py-2 text-[11px] opacity-40">尚無歷史紀錄</div>';
  if ($('deskSessionList')) $('deskSessionList').innerHTML = html;
  if ($('mobSessionList')) $('mobSessionList').innerHTML = html;
}

export function saveCurrentSessionSnapshot() {
  if (!state.messages.length) return;
  const firstUser = state.messages.find(m => m.agentId === 'user');
  const title = (firstUser?.text || state.mission || '10 AI 對話').slice(0, 26);
  state.sessions.unshift({ id: `sess-${Date.now()}`, title, messages: [...state.messages], updatedAt: nowTime() });
  if (state.sessions.length > 20) state.sessions.pop();
  persistAccountData();
  renderSessions();
}

export function renderChat() {
  renderSessions();
  const has = state.messages.length > 0;
  $('chatWelcome').classList.toggle('hidden', has);
  $('chatMessages').classList.toggle('hidden', !has);
  if (!has) {
    if (window.lucide) window.lucide.createIcons();
    return;
  }

  $('chatMessages').innerHTML = state.messages.map(m => {
    if (m.agentId === 'user') {
      return `<div class="msg-enter flex justify-end"><div class="max-w-[82%] rounded-3xl rounded-tr-md px-4 py-2.5 btn-mono-primary chat-prose font-medium">${esc(m.text)}</div></div>`;
    }
    const ag = AGENTS[m.agentId] || AGENTS.arch;
    return `
      <article class="msg-enter flex items-start gap-3">
        <div class="w-7 h-7 rounded-full app-card flex items-center justify-center shrink-0 mt-1 opacity-80"><i data-lucide="${ag.icon}" class="w-3.5 h-3.5"></i></div>
        <div class="flex-1 min-w-0">
          <div class="flex items-center gap-2 mb-1">
            <span class="text-xs font-semibold opacity-90">${esc(ag.name)}</span>
            <span class="text-[10px] font-mono opacity-40 ml-auto tabular-nums">${m.time}</span>
          </div>
          <div id="msg-body-${m.id}" class="chat-prose opacity-95">${renderMarkdown(m.text)}</div>
          ${m.artifact ? `<button type="button" data-open-art="${m.id}" class="mt-2.5 px-3.5 py-2 rounded-xl app-card text-xs font-medium inline-flex items-center gap-2 hover:border-white/25"><i data-lucide="layout-template" class="w-3.5 h-3.5 opacity-70"></i><span>${esc(m.artifact.title)}</span></button>` : ''}
          <div class="mt-1.5 flex gap-2 opacity-40 hover:opacity-100 transition text-[11px]">
            <button type="button" data-copy-m="${m.id}" class="hover:underline">複製</button>
            <button type="button" data-speak-m="${m.id}" class="hover:underline">朗讀</button>
            <button type="button" data-mem-m="${m.id}" class="hover:underline">存記憶</button>
            <button type="button" data-task-m="${m.id}" class="hover:underline">轉待辦</button>
          </div>
        </div>
      </article>`;
  }).join('');
  if (window.lucide) window.lucide.createIcons();
  $('chatScrollArea').scrollTop = $('chatScrollArea').scrollHeight;
}

export function initChatUI(onDataChanged) {
  const handleSessionClick = (e) => {
    const b = e.target.closest('[data-load-sess]');
    if (!b) return;
    const s = state.sessions.find(x => x.id === b.dataset.loadSess);
    if (!s) return;
    stopLoop();
    state.messages = [...(s.messages || [])];
    $('leftDrawerOverlay')?.classList.add('hidden');
    renderChat();
  };
  $('deskSessionList')?.addEventListener('click', handleSessionClick);
  $('mobSessionList')?.addEventListener('click', handleSessionClick);
  $('deskNewChatBtn')?.addEventListener('click', saveCurrentSessionSnapshot);
  $('mobNewChatBtn')?.addEventListener('click', saveCurrentSessionSnapshot);

  $('chatComposerForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const txt = $('chatInput').value.trim();
    if (!txt) return;
    $('chatInput').value = '';
    if (!state.messages.length) state.mission = txt;
    state.pendingInjection = txt;
    state.messages.push({ id: `u-${Date.now()}`, agentId: 'user', agentCode: 'USER', text: txt, time: nowTime() });
    appendAuditLog('USER', '下達指令', txt);
    persistAccountData();
    renderChat();
    startLoop();
  });

  document.querySelectorAll('.quick-prompt-btn').forEach(b => b.addEventListener('click', () => {
    $('chatInput').value = b.dataset.quick;
    $('chatComposerForm').dispatchEvent(new Event('submit', { cancelable: true }));
  }));

  $('startLoopMiniBtn').addEventListener('click', () => state.running ? stopLoop() : startLoop());
  $('stopLoopBtn').addEventListener('click', () => { stopLoop(); showToast('已中斷'); });
  $('voiceMicBtn').addEventListener('click', () => startVoiceRecognition(t => {
    $('chatInput').value = t;
    $('chatComposerForm').dispatchEvent(new Event('submit', { cancelable: true }));
  }));

  $('chatMessages').addEventListener('click', (e) => {
    const oa = e.target.closest('[data-open-art]'); if (oa) { const m = state.messages.find(x => x.id === oa.dataset.openArt); if (m?.artifact) openArtifact(m.artifact); return; }
    const cp = e.target.closest('[data-copy-m]'); if (cp) { const m = state.messages.find(x => x.id === cp.dataset.copyM); if (m) copyText(m.text); return; }
    const sp = e.target.closest('[data-speak-m]'); if (sp) { const m = state.messages.find(x => x.id === sp.dataset.speakM); if (m) speakText(m.text); return; }
    const mm = e.target.closest('[data-mem-m]'); if (mm) { const m = state.messages.find(x => x.id === mm.dataset.memM); if (m) { state.memories.unshift(m.text.slice(0, 140)); persistAccountData(); onDataChanged(); showToast('已存入記憶'); } return; }
    const tk = e.target.closest('[data-task-m]'); if (tk) { const m = state.messages.find(x => x.id === tk.dataset.taskM); if (m) { state.actionTasks.unshift({ text: m.text.slice(0, 120), done: false }); persistAccountData(); onDataChanged(); showToast('已轉入待辦'); } }
  });

  $('artTabPreview').addEventListener('click', () => { $('artifactFrame').classList.remove('hidden'); $('artifactCodePre').classList.add('hidden'); });
  $('artTabCode').addEventListener('click', () => { $('artifactFrame').classList.add('hidden'); $('artifactCodePre').classList.remove('hidden'); });
  $('closeArtifactPaneBtn').addEventListener('click', () => { $('artifactPane').classList.add('hidden'); $('artifactPane').classList.remove('flex'); });
  $('artDownloadBtn').addEventListener('click', () => { if (state.currentArtifact) downloadFile(state.currentArtifact.title, state.currentArtifact.code); });
  $('toggleArtifactPaneBtn').addEventListener('click', () => {
    if ($('artifactPane').classList.contains('hidden')) openArtifact(state.currentArtifact || { title: 'preview.html', lang: 'html', code: '<body style="background:#000;color:#fff;font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;"><h2>NEXUS 互動成品預覽區</h2></body>' });
    else { $('artifactPane').classList.add('hidden'); $('artifactPane').classList.remove('flex'); }
  });
}
