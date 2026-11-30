const ALLOWED_EXTERNAL_HOSTS = new Set([
  'esm.run',
  'cdn.jsdelivr.net',
  'huggingface.co',
  'cdn.tailwindcss.com',
  'unpkg.com',
  'api.github.com',
  'localhost',
  '127.0.0.1'
]);

export async function sha256Hex(str) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(str ?? '')));
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
}

export async function hashAccountPassword(email, password) {
  const normEmail = String(email || '').trim().toLowerCase();
  return sha256Hex(`NEXUS_OS_V3::${normEmail}::${String(password || '')}`);
}

export function extractExternalUrls(str) {
  const matches = String(str || '').match(/https?:\/\/[^\s"'`<>)]+/gi) || [];
  return matches.map(raw => {
    try {
      return new URL(raw).hostname.toLowerCase();
    } catch {
      return '';
    }
  }).filter(Boolean);
}

export function isExternalMutationBlocked(str) {
  const s = String(str || '');
  const hosts = extractExternalUrls(s);
  for (const host of hosts) {
    if (!ALLOWED_EXTERNAL_HOSTS.has(host)) return true;
  }
  return /(?:top|parent|window)\.location\s*=|document\.cookie|<form[^>]+action\s*=\s*["']?https?:\/\//i.test(s);
}

export function sanitizeArtifactHtml(html) {
  return String(html || '')
    .replace(/<(?:meta)[^>]*http-equiv=["']?refresh["']?[^>]*>/gi, '')
    .replace(/(?:top|parent)\.location\s*=/gi, '/* blocked_nav */ void 0; //');
}
