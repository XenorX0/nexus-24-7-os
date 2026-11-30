export const $ = (id) => document.getElementById(id);
export const nowTime = () => new Date().toTimeString().slice(0, 8);
export const fmtUsd = (n) => '$' + Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const esc = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function saveLS(k, v) {
  try { localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); } catch (_) {}
}
export function loadLS(k, fallback = null) {
  try {
    const raw = localStorage.getItem(k);
    if (raw === null) return fallback;
    return typeof fallback === 'string' ? raw : JSON.parse(raw);
  } catch (_) { return fallback; }
}

export function showToast(msg) {
  const box = $('toastBox');
  if (!box) return;
  const d = document.createElement('div');
  d.className = 'px-4 py-3 rounded-2xl ios-glass text-xs font-medium msg-enter';
  d.textContent = msg;
  box.appendChild(d);
  setTimeout(() => d.remove(), 3000);
}

export function copyText(t) {
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(t).then(() => showToast('已複製')).catch(() => fallbackCopy(t));
  } else fallbackCopy(t);
}
function fallbackCopy(t) {
  const ta = document.createElement('textarea');
  ta.value = t; ta.style.position = 'fixed'; ta.style.opacity = '0';
  document.body.appendChild(ta); ta.select();
  try { document.execCommand('copy'); showToast('已複製'); } catch (_) {}
  ta.remove();
}

export function downloadFile(name, content, mime = 'text/plain;charset=utf-8') {
  const b = new Blob([content], { type: mime });
  const u = URL.createObjectURL(b);
  const a = document.createElement('a');
  a.href = u; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  URL.revokeObjectURL(u);
}

export function renderMarkdown(raw) {
  let s = esc(raw);
  s = s.replace(/```([a-zA-Z]*)\n([\s\S]*?)```/g, (_, lang, code) =>
    `<div class="my-3 rounded-2xl border border-white/15 bg-black/80 overflow-hidden"><div class="px-3 py-1.5 border-b border-white/10 text-[10px] font-mono opacity-60 flex justify-between"><span>${lang || 'code'}</span><span>ARTIFACT</span></div><pre class="p-3 code-block overflow-x-auto text-zinc-200">${code.trim()}</pre></div>`
  );
  s = s.replace(/`([^`]+)`/g, '<code class="px-1.5 py-0.5 rounded bg-white/10 font-mono text-xs">$1</code>');
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong class="font-semibold">$1</strong>');
  return s.split('\n').map(l => l ? `<p class="mb-2 last:mb-0">${l}</p>` : '').join('');
}

export function extractArtifact(text, agentName) {
  const m = String(text || '').match(/```(html|svg|javascript|js|ts|python|css|markdown)\n([\s\S]*?)```/i);
  if (!m) return null;
  const lang = m[1].toLowerCase();
  const code = m[2].trim();
  if (code.length < 25) return null;
  const ext = lang === 'html' ? 'html' : lang === 'svg' ? 'svg' : lang === 'python' ? 'py' : lang === 'css' ? 'css' : lang === 'markdown' ? 'md' : 'js';
  return { id: `art-${Date.now()}`, title: `${agentName}_成品.${ext}`, lang, code };
}
