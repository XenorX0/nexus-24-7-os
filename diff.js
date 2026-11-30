export function computeLineDiff(oldText, newText) {
  const a = String(oldText || '').split('\n');
  const b = String(newText || '').split('\n');
  const max = Math.max(a.length, b.length);
  const lines = [];
  for (let i = 0; i < max; i++) {
    const la = a[i], lb = b[i];
    if (la === lb) {
      if (la !== undefined) lines.push({ type: 'same', text: '  ' + la });
    } else {
      if (la !== undefined) lines.push({ type: 'del', text: '- ' + la });
      if (lb !== undefined) lines.push({ type: 'add', text: '+ ' + lb });
    }
  }
  return lines;
}
