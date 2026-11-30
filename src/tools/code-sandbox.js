import { isExternalMutationBlocked } from '../core/security.js';

export function auditHtmlArtifact(html) {
  const code = String(html || '');
  const issues = [];
  const warnings = [];
  let score = 100;

  if (!code.trim() || code.trim().length < 40) {
    issues.push('內容過短或為空');
    score -= 50;
  }
  if (isExternalMutationBlocked(code)) {
    issues.push('偵測到未授權外站請求或跳轉（已封鎖）');
    score -= 40;
  }
  if (/eval\s*\(|new\s+Function\s*\(/i.test(code)) {
    warnings.push('包含動態 eval/Function 呼叫');
    score -= 15;
  }
  if (!/<style|<link|class=/i.test(code)) {
    warnings.push('缺少 CSS 樣式定義');
    score -= 10;
  }
  if (!/viewport/i.test(code)) {
    warnings.push('建議加入 mobile viewport 設定');
    score -= 5;
  }
  if (/https?:\/\/[^\s"'<>]+/i.test(code) && !/cdn\.tailwindcss|cdn\.jsdelivr|unpkg\.com|esm\.run/i.test(code)) {
    warnings.push('請確認外部資源僅用於本機安全預覽');
  }

  return {
    passed: issues.length === 0,
    score: Math.max(0, score),
    issues,
    warnings
  };
}

export function runJsInSandbox(code) {
  const logs = [];
  const t0 = performance.now();
  const safeConsole = {
    log: (...args) => logs.push(args.map(a => typeof a === 'object' ? JSON.stringify(a) : String(a)).join(' ')),
    warn: (...args) => logs.push('[WARN] ' + args.join(' ')),
    error: (...args) => logs.push('[ERR] ' + args.join(' '))
  };
  try {
    const fn = new Function(
      'console', 'window', 'document', 'fetch', 'XMLHttpRequest', 'localStorage', 'sessionStorage',
      `"use strict";\n${String(code || '')}`
    );
    const result = fn(safeConsole, undefined, undefined, undefined, undefined, undefined, undefined);
    return {
      ok: true,
      logs,
      result: result === undefined ? null : result,
      elapsedMs: Math.round(performance.now() - t0)
    };
  } catch (err) {
    return {
      ok: false,
      logs,
      error: err.message,
      elapsedMs: Math.round(performance.now() - t0)
    };
  }
}
