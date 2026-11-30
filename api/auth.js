// Vercel Serverless Function: /api/auth
// Real Email + Password Sign-Up & Sign-In backed by Supabase PostgreSQL (nexus_accounts)
import crypto from 'node:crypto';

function hashPassword(password, salt) {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const sbUrl = (process.env.SUPABASE_URL || '').replace(/\/$/, '');
  const sbServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  if (!sbUrl || !sbServiceKey) {
    return res.status(501).json({ error: 'SUPABASE_NOT_CONFIGURED' });
  }

  const { action, email, password, name } = req.body || {};
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!cleanEmail || !password || String(password).length < 6) {
    return res.status(400).json({ error: '請輸入有效 Email 與至少 6 碼密碼' });
  }

  const headers = {
    apikey: sbServiceKey,
    Authorization: `Bearer ${sbServiceKey}`,
    'Content-Type': 'application/json'
  };

  try {
    const q = await fetch(`${sbUrl}/rest/v1/nexus_accounts?email=eq.${encodeURIComponent(cleanEmail)}&select=*`, { headers });
    const rows = q.ok ? await q.json() : [];
    const existing = rows[0];

    if (action === 'signup') {
      if (existing) return res.status(409).json({ error: '此 Email 已註冊，請改用登入' });
      const salt = crypto.randomBytes(16).toString('hex');
      const pwHash = hashPassword(password, salt);
      const token = crypto.randomBytes(32).toString('hex');
      const ins = await fetch(`${sbUrl}/rest/v1/nexus_accounts`, {
        method: 'POST',
        headers: { ...headers, Prefer: 'return=representation' },
        body: JSON.stringify({
          email: cleanEmail,
          display_name: String(name || cleanEmail.split('@')[0]).slice(0, 40),
          password_salt: salt,
          password_hash: pwHash,
          session_token: token
        })
      });
      if (!ins.ok) throw new Error('建立資料庫帳號失敗');
      const created = (await ins.json())[0];
      return res.status(200).json({
        user: { id: created.id, email: created.email, name: created.display_name },
        token
      });
    }

    // Login
    if (!existing) return res.status(401).json({ error: '查無此帳號，請先點擊「建立新帳號」' });
    const checkHash = hashPassword(password, existing.password_salt);
    if (checkHash !== existing.password_hash) {
      return res.status(401).json({ error: '密碼錯誤' });
    }
    const token = crypto.randomBytes(32).toString('hex');
    await fetch(`${sbUrl}/rest/v1/nexus_accounts?id=eq.${encodeURIComponent(existing.id)}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ session_token: token, last_login_at: new Date().toISOString() })
    });
    return res.status(200).json({
      user: { id: existing.id, email: existing.email, name: existing.display_name },
      token
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}
