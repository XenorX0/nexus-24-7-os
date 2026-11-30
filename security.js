export async function sha256Hex(str) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
}

export function isExternalMutationBlocked(str) {
  const s = String(str || '').toLowerCase();
  return /https?:\/\/(?!esm\.run|cdn\.jsdelivr\.net|huggingface\.co|api\.github\.com)/i.test(s) || /<script\b|<iframe\b|location\.href/i.test(s);
}
