import { state, appendAuditLog, persistAccountData } from '../core/state.js';
import { $, esc, copyText, showToast, downloadFile } from '../core/utils.js';
import { buildZipBlob, exportWorkspaceZip } from '../tools/zip-packager.js';
import { runJsInSandbox, auditHtmlArtifact } from '../tools/code-sandbox.js';
import { computeLineDiff } from '../core/diff.js';
import { openArtifact } from './chat-ui.js';

export function renderCodeTab() {
  $('codeCountNum').textContent = String(state.files.length);
  $('fileTabs').innerHTML = state.files.length
    ? state.files.map(f => `<button type="button" data-fid="${f.id}" class="shrink-0 px-2.5 py-1 rounded-full text-xs font-mono ${f.id === state.activeFileId ? 'btn-mono-primary font-bold' : 'opacity-60'}">${esc(f.name)}</button>`).join('')
    : '<span class="text-xs font-mono opacity-50">尚無 AI 產出檔案</span>';
  const cur = state.files.find(f => f.id === state.activeFileId);
  if (cur) {
    const qaTag = typeof cur.qaScore === 'number' ? ` · QA ${cur.qaScore}分` : '';
    $('activeFileName').textContent = `${cur.name}${qaTag}`;
    $('codeDisplay').textContent = cur.content;
  }
}

async function pushFileToGitHub({ token, repo, path, content, message }) {
  const headers = {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
    'Content-Type': 'application/json'
  };
  const apiUrl = `https://api.github.com/repos/${repo}/contents/${path}`;
  let sha;
  const getRes = await fetch(apiUrl, { headers });
  if (getRes.ok) {
    const existing = await getRes.json();
    sha = existing.sha;
  }
  const b64 = btoa(unescape(encodeURIComponent(content)));
  const putRes = await fetch(apiUrl, {
    method: 'PUT',
    headers,
    body: JSON.stringify({ message, content: b64, ...(sha ? { sha } : {}) })
  });
  if (!putRes.ok) {
    const err = await putRes.json().catch(() => ({}));
    throw new Error(err.message || `GitHub HTTP ${putRes.status}`);
  }
  return putRes.json();
}

export function initCodeUI() {
  $('fileTabs').addEventListener('click', (e) => {
    const b = e.target.closest('[data-fid]');
    if (b) { state.activeFileId = b.dataset.fid; renderCodeTab(); }
  });
  $('copyCodeBtn').addEventListener('click', () => copyText($('codeDisplay').textContent));
  $('openInArtifactBtn').addEventListener('click', () => {
    const cur = state.files.find(f => f.id === state.activeFileId);
    openArtifact({ title: cur?.name || 'preview.html', lang: 'html', code: $('codeDisplay').textContent, qaScore: cur?.qaScore });
  });

  $('runSandboxBtn')?.addEventListener('click', () => {
    const code = $('codeDisplay').textContent;
    const con = $('codeToolConsole');
    if (con) con.classList.remove('hidden');
    if (/<html|<body|<div/i.test(code)) {
      const qa = auditHtmlArtifact(code);
      if (con) con.textContent = `[QA-04 靜態安全稽核] 評分：${qa.score}/100 (${qa.passed ? '通過' : '未通過'})\n問題：${qa.issues.join('、') || '無'}\n建議：${qa.warnings.join('、') || '無'}`;
      return;
    }
    const res = runJsInSandbox(code);
    if (con) {
      con.textContent = res.ok
        ? `[JS 沙盒執行完成 · ${res.elapsedMs}ms]\n${res.logs.join('\n') || '(無 console 輸出)'}\n回傳值：${JSON.stringify(res.result)}`
        : `[JS 沙盒錯誤 · ${res.elapsedMs}ms] ${res.error}`;
    }
  });

  $('diffCodeBtn')?.addEventListener('click', () => {
    const con = $('codeToolConsole');
    if (!con) return;
    con.classList.remove('hidden');
    if (state.files.length < 2) {
      con.textContent = '[Diff 比對] 至少需要 2 份 AI 產出版本才能進行差異比對。';
      return;
    }
    const idx = state.files.findIndex(f => f.id === state.activeFileId);
    const cur = state.files[idx] || state.files[state.files.length - 1];
    const prev = state.files[Math.max(0, (idx > 0 ? idx - 1 : state.files.length - 2))];
    const diff = computeLineDiff(prev.content, cur.content);
    con.textContent = `[Diff 比對：${prev.name} → ${cur.name}]\n` + (diff.slice(0, 80).join('\n') || '(兩版內容完全相同)');
  });

  $('exportAllZipBtn')?.addEventListener('click', () => {
    const blob = exportWorkspaceZip(state);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nexus-enterprise-workspace-${Date.now()}.zip`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    appendAuditLog('USER', '匯出工作區 ZIP', `${state.files.length} 份成品`);
    persistAccountData();
    showToast('已匯出完整企業工作區 .zip');
  });

  $('openGhSyncBtn')?.addEventListener('click', () => $('ghSyncModal')?.classList.remove('hidden'));
  $('closeGhSyncBtn')?.addEventListener('click', () => $('ghSyncModal')?.classList.add('hidden'));
  $('ghSyncForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const token = $('ghTokenInput').value.trim();
    const repo = $('ghRepoInput').value.trim();
    if (!token || !repo) { showToast('請填寫 GitHub Token 與 Repo'); return; }
    const cur = state.files.find(f => f.id === state.activeFileId);
    if (!cur) { showToast('目前沒有可推送的 AI 產出檔案'); return; }
    try {
      $('ghSyncStatus').textContent = '正在推送至 GitHub...';
      await pushFileToGitHub({
        token,
        repo,
        path: `artifacts/${cur.name}`,
        content: cur.content,
        message: `NEXUS Enterprise Sync: ${cur.name}`
      });
      $('ghSyncStatus').textContent = `推送成功！已寫入 ${repo}/artifacts/${cur.name}`;
      appendAuditLog('OPS-05', 'GitHub 推送成功', `${repo}/artifacts/${cur.name}`);
      persistAccountData();
      showToast('已成功同步至 GitHub');
    } catch (err) {
      $('ghSyncStatus').textContent = `失敗：${err.message}`;
      showToast(`GitHub 同步失敗：${err.message}`);
    }
  });

  $('mountLocalFolderBtn').addEventListener('click', async () => {
    if (!window.showDirectoryPicker) { showToast('請在電腦版 Chrome / Edge / Windows .exe 使用本機直寫'); return; }
    try {
      state.localDirHandle = await window.showDirectoryPicker({ mode: 'readwrite' });
      $('localFolderLabel').textContent = `已掛載：${state.localDirHandle.name}`;
      appendAuditLog('USER', '掛載本機資料夾', state.localDirHandle.name);
      showToast(`已連結電腦資料夾「${state.localDirHandle.name}」`);
    } catch (_) {}
  });

  $('saveToPcBtn').addEventListener('click', async () => {
    if (!state.localDirHandle) { showToast('請先掛載電腦本機資料夾'); return; }
    try {
      const cur = state.files.find(f => f.id === state.activeFileId);
      const fn = cur?.name || 'output.html';
      const fh = await state.localDirHandle.getFileHandle(fn, { create: true });
      const w = await fh.createWritable();
      await w.write($('codeDisplay').textContent);
      await w.close();
      appendAuditLog('DEV-02', '寫入本機硬碟', `${state.localDirHandle.name}/${fn}`);
      showToast(`已直接寫入硬碟：${state.localDirHandle.name}/${fn}`);
    } catch (e) { showToast(e.message); }
  });

  window.__nexusTools = { buildZipBlob, exportWorkspaceZip, runJsInSandbox, auditHtmlArtifact, computeLineDiff, downloadFile };
}
