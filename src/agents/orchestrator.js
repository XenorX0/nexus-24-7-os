import { state, persistAccountData } from '../core/state.js';
import { AGENTS } from './registry.js';
import { buildAgentPrompt } from './prompt-builder.js';
import { generateZeroKeyReply } from '../engines/router.js';
import { recordInferenceMetric } from '../engines/telemetry.js';
import { auditHtmlArtifact } from '../tools/code-sandbox.js';
import { sanitizeArtifactHtml } from '../core/security.js';
import { $, nowTime, renderMarkdown, extractArtifact, showToast } from '../core/utils.js';
import { speakText } from '../core/voice.js';

let hooks = { renderChat: () => {}, renderHeader: () => {}, renderCode: () => {}, renderVault: () => {}, openArtifact: () => {} };
export function bindOrchestratorHooks(h) { hooks = { ...hooks, ...h }; }

export function scheduleNext(ms) {
  if (state.timer) clearTimeout(state.timer);
  if (state.running) state.timer = setTimeout(runStep, ms);
}

export function startLoop() {
  if (!state.running) {
    state.running = true;
    hooks.renderHeader();
    scheduleNext(60);
  }
}

export function stopLoop() {
  state.running = false;
  if (state.timer) clearTimeout(state.timer);
  hooks.renderHeader();
}

function selectSmartAgent(active, inj) {
  if (state.priorityAgentId && AGENTS[state.priorityAgentId]?.enabled) {
    const picked = AGENTS[state.priorityAgentId];
    state.priorityAgentId = null;
    return picked;
  }
  if (inj) {
    const q = inj.toLowerCase();
    let best = null;
    let bestHits = 0;
    for (const a of active) {
      const hits = (a.keywords || []).reduce((acc, kw) => acc + (q.includes(kw) ? 1 : 0), 0);
      if (hits > bestHits) { bestHits = hits; best = a; }
    }
    if (best) return best;
  }
  if (state.stepIndex >= active.length) state.stepIndex = 0;
  const chosen = active[state.stepIndex];
  state.stepIndex += 1;
  return chosen;
}

function extractStructuredTags(text) {
  const taskMatches = [...String(text || '').matchAll(/\[TASK:\s*([^\]]+)\]/gi)];
  for (const m of taskMatches) {
    const task = m[1].trim();
    if (task && !state.actionTasks.some(t => t.text === task)) {
      state.actionTasks.unshift({ id: `t-${Date.now()}`, text: task, done: false });
      if (state.actionTasks.length > 50) state.actionTasks.pop();
    }
  }
  const memMatches = [...String(text || '').matchAll(/\[MEMORY:\s*([^\]]+)\]/gi)];
  for (const m of memMatches) {
    const mem = m[1].trim();
    if (mem && !state.memories.includes(mem)) {
      state.memories.unshift(mem);
      if (state.memories.length > 40) state.memories.pop();
    }
  }
}

async function runSingle(agent, inj) {
  const msgId = `m-${Date.now()}-${Math.random().toString(16).slice(2, 5)}`;
  state.messages.push({ id: msgId, agentId: agent.id, agentCode: agent.code, text: '...', time: nowTime(), provider: '$0' });
  hooks.renderChat();

  const prompt = buildAgentPrompt(agent, inj);
  const t0 = performance.now();
  const res = await generateZeroKeyReply(
    prompt,
    agent.temp,
    (statusText) => { if ($('typingText')) $('typingText').textContent = statusText; },
    (liveText) => {
      const m = state.messages.find(x => x.id === msgId);
      if (m) m.text = liveText;
      const body = document.getElementById(`msg-body-${msgId}`);
      if (body) {
        body.innerHTML = renderMarkdown(liveText);
        if ($('chatScrollArea')) $('chatScrollArea').scrollTop = $('chatScrollArea').scrollHeight;
      }
      if ($('speedBadge')) {
        const sec = Math.max(0.2, (performance.now() - t0) / 1000);
        $('speedBadge').textContent = `${Math.round((liveText.length / 2) / sec)} tok/s`;
      }
    }
  );

  const elapsedMs = performance.now() - t0;
  recordInferenceMetric({ engine: res.provider, tokens: res.tokens, latencyMs: elapsedMs, fallback: !!res.fallback });
  state.realTokens += res.tokens;
  extractStructuredTags(res.text);

  const m = state.messages.find(x => x.id === msgId);
  const art = extractArtifact(res.text, agent.name);
  if (m) {
    m.text = res.text;
    m.provider = `${res.provider} · ${Math.round(elapsedMs)}ms`;
    if (art) {
      if (art.lang === 'html') art.code = sanitizeArtifactHtml(art.code);
      m.artifact = art;
    }
  }

  if (art) {
    if (art.lang === 'html') {
      const qa = auditHtmlArtifact(art.code);
      art.qaScore = qa.score;
      if (!qa.passed) showToast(`QA-04 安全提醒 (${qa.score}分)：${qa.issues.join('、')}`);
    }
    state.files.push({ id: art.id, name: art.title, content: art.code, qaScore: art.qaScore });
    state.activeFileId = art.id;
    hooks.renderCode();
    if (window.innerWidth >= 1024) hooks.openArtifact(art);
  }
  return res;
}

export async function runStep() {
  if (!state.running || state.inFlight) return;
  state.inFlight = true;
  const active = Object.values(AGENTS).filter(a => a.enabled).sort((a, b) => b.score - a.score);
  if (!active.length) {
    state.inFlight = false;
    stopLoop();
    return;
  }
  const inj = state.pendingInjection;
  state.pendingInjection = null;
  try {
    const agent = selectSmartAgent(active, inj);
    hooks.renderHeader(agent.name);
    const res = await runSingle(agent, inj);
    if (state.autoSpeak) speakText(`${agent.name}說：${res.text}`);
    state.inFlight = false;
    await persistAccountData();
    hooks.renderChat();
    hooks.renderVault();
    if (state.running) scheduleNext(140);
  } catch (err) {
    state.inFlight = false;
    stopLoop();
    showToast(`引擎錯誤：${err.message}`);
  }
}
