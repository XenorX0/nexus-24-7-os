// Vercel Serverless Function: /api/sync
// Permanently saves & loads ALL user records in Supabase PostgreSQL (nexus_cloud_records)
export default async function handler(req, res) {
  const sbUrl = (process.env.SUPABASE_URL || '').replace(/\/$/, '');
  const sbServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  if (!sbUrl || !sbServiceKey) {
    return res.status(501).json({ error: 'SUPABASE_NOT_CONFIGURED' });
  }

  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim();
  if (!token) return res.status(401).json({ error: 'Unauthorized' });

  const headers = {
    apikey: sbServiceKey,
    Authorization: `Bearer ${sbServiceKey}`,
    'Content-Type': 'application/json'
  };

  try {
    // Verify session token
    const uRes = await fetch(`${sbUrl}/rest/v1/nexus_accounts?session_token=eq.${encodeURIComponent(token)}&select=id,email`, { headers });
    const users = uRes.ok ? await uRes.json() : [];
    const user = users[0];
    if (!user) return res.status(401).json({ error: 'Invalid session' });

    if (req.method === 'GET') {
      const r = await fetch(`${sbUrl}/rest/v1/nexus_cloud_records?account_id=eq.${encodeURIComponent(user.id)}&select=payload,updated_at`, { headers });
      const rows = r.ok ? await r.json() : [];
      return res.status(200).json({ payload: rows[0]?.payload || null, updatedAt: rows[0]?.updated_at || null });
    }

    if (req.method === 'POST') {
      const { payload } = req.body || {};
      const up = await fetch(`${sbUrl}/rest/v1/nexus_cloud_records`, {
        method: 'POST',
        headers: { ...headers, Prefer: 'resolution=merge-duplicates' },
        body: JSON.stringify({
          account_id: user.id,
          email: user.email,
          payload: payload || {},
          updated_at: new Date().toISOString()
        })
      });
      if (!up.ok) throw new Error(`DB Sync HTTP ${up.status}`);
      return res.status(200).json({ ok: true, syncedAt: new Date().toISOString() });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}
