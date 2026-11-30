import { state, persistAccountData, appendAuditLog } from '../core/state.js';
import { AGENTS } from '../agents/registry.js';
import { $, esc, nowTime, renderMarkdown, copyText, downloadFile, showToast } from '../core/utils.js';
import { speakText, startVoiceRecognition } from '../core/voice.js';
import { startLoop, stopLoop } from '../agents/orchestrator.js';

export function openArtifact(art) {
  if (!art) return;
  state.currentArtifact = art;
  $('artifactTitle').textContent = art.title;
  const qaLabel = typeof art.qaScore === 'number' ? ` · QA ${art.qaScore}分` : '';
  $('artifactSub').textContent = `${art.lang.toUpperCase()} · ${art.code.length} 字元${qaLabel}`;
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

export function renderAgentMatrixStrip() {
  const strip = $('agentMatrixStrip');
  if (!strip) return;
  strip.innerHTML = Object.values(AGENTS).map(ag => {
    const isPriority = state.priorityAgentId === ag.id;
    const cls = !ag.enabled
      ? 'opacity-30 border-white/5'
      : isPriority
        ? 'btn-mono-primary font-bold'
        : 'app-card opacity-85 hover:opacity-100';
    return `<button type="button" data-prio-agent="${ag.id}" class="shrink-0 px-2.5 py-1 rounded-full text-[11px] font-mono inline-flex items-center gap-1.5 ${cls}" title="${esc(ag.desc)}">
      <i data-lucide="${ag.icon}" class="w-3 h-3"></i><span>${esc(ag.code)}</span>
    </button>`;
  }).join('');
}

export function renderChat() {
  renderAgentMatrixStrip();
  document.querySelectorAll('[data-chatmode]').forEach(b => {
    const act = b.dataset.chatmode === state.chatMode;
    b.className = act ? 'px-2.5 py-1 rounded-full btn-mono-primary text-[11px] font-bold' : 'px-2.5 py-1 rounded-full opacity-65 text-[11px] hover:opacity-100';
  });
  document.querySelectorAll('[data-depth]').forEach(b => {
    const act = b.dataset.depth === state.depth;
    b.className = act ? 'px-2 py-1 rounded-full btn-mono-primary text-[10px] font-mono font-bold' : 'px-2 py-1 rounded-full opacity-60 text-[10px] font-mono hover:opacity-100';
  });

  const has = state.messages.length > 0;
  $('chatWelcome').classList.toggle('hidden', has);
  $('chatMessages').classList.toggle('hidden', !has);
  if (!has) {
    if (window.lucide) window.lucide.createIcons();
    return;
  }

  $('chatMessages').innerHTML = state.messages.map(m => {
    if (m.agentId === 'user') {
      return `<div class="msg-enter flex justify-end"><div class="max-w-[82%] rounded-3xl rounded-tr-md px-4 py-3 btn-mono-primary chat-prose font-medium">${esc(m.text)}</div></div>`;
    }
    const ag = AGENTS[m.agentId] || AGENTS.arch;
    const qaTag = m.artifact && typeof m.artifact.qaScore === 'number'
      ? `<span class="ent-badge ml-1">QA ${m.artifact.qaScore}分</span>`
      : '';
    return `
      <article class="msg-enter flex items-start gap-3">
        <div class="w-8 h-8 rounded-full app-card flex items-center justify-center shrink-0 mt-0.5"><i data-lucide="${ag.icon}" class="w-4 h-4"></i></div>
        <div class="flex-1 min-w-0">
          <div class="flex items-center gap-2 mb-1">
            <span class="text-sm font-semibold">${esc(ag.name)}</span>
            <span class="ent-badge">${esc(ag.code)}</span>
            <span class="text-[10px] font-mono opacity-45 ml-auto tabular-nums">${m.time} · ${esc(m.provider || '$0')}</span>
          </div>
          <div id="msg-body-${m.id}" class="chat-prose opacity-95">${renderMarkdown(m.text)}</div>
          ${m.artifact ? `<button type="button" data-open-art="${m.id}" class="mt-2.5 px-3.5 py-2 rounded-2xl app-elevated text-xs font-semibold inline-flex items-center gap-2 hover:border-white/30"><i data-lucide="layout-template" class="w-4 h-4"></i><span>開啟互動成品：${esc(m.artifact.title)}</span>${qaTag}</button>` : ''}
          <div class="mt-2 flex flex-wrap gap-1.5 opacity-55 hover:opacity-100 transition">
            <button type="button" data-copy-m="${m.id}" class="px-2 py-1 rounded-lg hover:bg-white/10 text-[11px]">複製</button>
            <button type="button" data-speak-m="${m.id}" class="px-2 py-1 rounded-lg hover:bg-white/10 text-[11px]">朗讀</button>
            <button type="button" data-mem-m="${m.id}" class="px-2 py-1 rounded-lg hover:bg-white/10 text-[11px]">存記憶</button>
            <button type="button" data-task-m="${m.id}" class="px-2 py-1 rounded-lg hover:bg-white/10 text-[11px]">轉待辦</button>
          </div>
        </div>
      </article>`;
  }).join('');
  if (window.lucide) window.lucide.createIcons();
  $('chatScrollArea').scrollTop = $('chatScrollArea').scrollHeight;
}

export function initChatUI(onDataChanged) {
  $('agentMatrixStrip')?.addEventListener('click', (e) => {
    const b = e.target.closest('[data-prio-agent]');
    if (!b) return;
    const id = b.dataset.prioAgent;
    if (!AGENTS[id]?.enabled) { showToast(`${AGENTS[id]?.name || id} 目前已停用`); return; }
    state.priorityAgentId = state.priorityAgentId === id ? null : id;
    renderAgentMatrixStrip();
    if (window.lucide) window.lucide.createIcons();
    if (state.priorityAgentId) showToast(`已指定 ${AGENTS[id].name} (${AGENTS[id].code}) 優先接話`);
  });

  document.querySelectorAll('[data-chatmode]').forEach(b => b.addEventListener('click', () => {
    state.chatMode = b.dataset.chatmode;
    appendAuditLog('USER', '切換模式', state.chatMode === 'redteam' ? '紅隊挑刺模式' : '10 AI 協作模式');
    persistAccountData();
    renderChat();
  }));

  document.querySelectorAll('[data-depth]').forEach(b => b.addEventListener('click', () => {
    state.depth = b.dataset.depth;
    persistAccountData();
    renderChat();
  }));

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
  $('stopLoopBtn').addEventListener('click', () => { stopLoop(); showToast('已中斷 10 AI 對話'); });
  $('voiceMicBtn').addEventListener('click', () => startVoiceRecognition(t => {
    $('chatInput').value = t;
    $('chatComposerForm').dispatchEvent(new Event('submit', { cancelable: true }));
  }));

  $('chatMessages').addEventListener('click', (e) => {
    const oa = e.target.closest('[data-open-art]'); if (oa) { const m = state.messages.find(x => x.id === oa.dataset.openArt); if (m?.artifact) openArtifact(m.artifact); return; }
    const cp = e.target.closest('[data-copy-m]'); if (cp) { const m = state.messages.find(x => x.id === cp.dataset.copyM); if (m) copyText(m.text); return; }
    const sp = e.target.closest('[data-speak-m]'); if (sp) { const m = state.messages.find(x => x.id === sp.dataset.speakM); if (m) speakText(m.text); return; }
    const mm = e.target.closest('[data-mem-m]'); if (mm) { const m = state.messages.find(x => x.id === mm.dataset.memM); if (m) { state.memories.unshift(m.text.slice(0, 140)); persistAccountData(); onDataChanged(); showToast('已存入長期記憶'); } return; }
    const tk = e.target.closest('[data-task-m]'); if (tk) { const m = state.messages.find(x => x.id === tk.dataset.taskM); if (m) { state.actionTasks.unshift({ text: m.text.slice(0, 120), done: false }); persistAccountData(); onDataChanged(); showToast('已轉入實作待辦'); } }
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
