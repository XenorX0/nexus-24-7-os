export function runSandboxedJS(code) {
  const logs = [];
  const safeConsole = {
    log: (...args) => logs.push(args.map(a => typeof a === 'object' ? JSON.stringify(a) : String(a)).join(' ')),
    warn: (...args) => logs.push('[WARN] ' + args.join(' ')),
    error: (...args) => logs.push('[ERR] ' + args.join(' '))
  };
  const t0 = performance.now();
  try {
    const fn = new Function('console', '"use strict";\n' + code);
    fn(safeConsole);
    return { ok: true, ms: Math.round(performance.now() - t0), output: logs.join('\n') || '✓ 0 errors' };
  } catch (err) {
    return { ok: false, ms: Math.round(performance.now() - t0), error: String(err.stack || err.message), output: logs.join('\n') };
  }
}

export function auditHtmlArtifact(html) {
  const issues = [];
  const s = String(html || '');
  if (!/<html|<body|<div|<section/i.test(s)) issues.push('缺少基本 HTML 結構標籤');
  if (/alert\(|confirm\(|prompt\(/i.test(s)) issues.push('使用了原生阻斷式彈窗 (alert/confirm)');
  if (/http:\/\//i.test(s)) issues.push('包含不安全的明文 http:// 連結');
  return { passed: issues.length === 0, issues };
}
