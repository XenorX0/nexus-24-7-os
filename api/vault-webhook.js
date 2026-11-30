// Vercel Serverless Function: /api/vault-webhook
// Receives real payment webhooks and appends directly into Supabase ai_vault_ledger (held_in_ai_vault = true)
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const sbUrl = (process.env.SUPABASE_URL || '').replace(/\/$/, '');
  const sbServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  if (!sbUrl || !sbServiceKey) return res.status(501).json({ error: 'SUPABASE_NOT_CONFIGURED' });

  const { amountUsd, sourceLabel, email } = req.body || {};
  const amt = Number(amountUsd);
  if (!Number.isFinite(amt) || amt <= 0) return res.status(400).json({ error: 'Invalid amountUsd' });

  const r = await fetch(`${sbUrl}/rest/v1/nexus_vault_transactions`, {
    method: 'POST',
    headers: {
      apikey: sbServiceKey,
      Authorization: `Bearer ${sbServiceKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      email: email || 'owner',
      tx_type: 'inflow',
      amount_usd: amt,
      source_label: String(sourceLabel || 'Webhook Payment'),
      held_in_ai_vault: true
    })
  });
  return res.status(r.ok ? 200 : 500).json({ ok: r.ok });
}
