import { state } from '../core/state.js';
import { $, esc, copyText, showToast } from '../core/utils.js';
import { buildZipBlob } from '../tools/zip-packager.js';
import { runSandboxedJS } from '../tools/code-sandbox.js';
import { computeLineDiff } from '../core/diff.js';
import { openArtifact } from './chat-ui.js';

export function renderCodeTab() {
  $('codeCountNum').textContent = String(state.files.length);
  $('fileTabs').innerHTML = state.files.length
    ? state.files.map(f => `<button type="button" data-fid="${f.id}" class="px-2.5 py-1 rounded-full text-xs font-mono ${f.id === state.activeFileId ? 'btn-mono-primary font-bold' : 'opacity-60'}">${esc(f.name)}</button>`).join('')
    : '<span class="text-xs font-mono opacity-50">尚無檔案</span>';
  const cur = state.files.find(f => f.id === state.activeFileId);
  if (cur) { $('activeFileName').textContent = cur.name; $('codeDisplay').textContent = cur.content; }
}

export function initCodeUI() {
  $('fileTabs').addEventListener('click', (e) => { const b = e.target.closest('[data-fid]'); if (b) { state.activeFileId = b.dataset.fid; renderCodeTab(); } });
  $('copyCodeBtn').addEventListener('click', () => copyText($('codeDisplay').textContent));
  $('openInArtifactBtn').addEventListener('click', () => openArtifact({ title: $('activeFileName').textContent || 'preview.html', lang: 'html', code: $('codeDisplay').textContent }));
  $('mountLocalFolderBtn').addEventListener('click', async () => {
    if (!window.showDirectoryPicker) { showToast('請在電腦版 Chrome / Edge / Windows .exe 使用本機直寫'); return; }
    try {
      state.localDirHandle = await window.showDirectoryPicker({ mode: 'readwrite' });
      $('localFolderLabel').textContent = `已掛載：${state.localDirHandle.name}`;
      showToast(`已連結電腦資料夾「${state.localDirHandle.name}」`);
    } catch (_) {}
  });
  $('saveToPcBtn').addEventListener('click', async () => {
    if (!state.localDirHandle) { showToast('請先掛載電腦本機資料夾'); return; }
    try {
      const fn = $('activeFileName').textContent || 'output.html';
      const fh = await state.localDirHandle.getFileHandle(fn, { create: true });
      const w = await fh.createWritable(); await w.write($('codeDisplay').textContent); await w.close();
      showToast(`已直接寫入硬碟：${state.localDirHandle.name}/${fn}`);
    } catch (e) { showToast(e.message); }
  });
  // Expose real helpers globally for future sandbox/diff buttons
  window.__nexusTools = { buildZipBlob, runSandboxedJS, computeLineDiff };
}
