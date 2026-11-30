// Vercel Serverless Function: /api/chat
// Reads GROQ_API_KEY and GEMINI_API_KEY securely from Vercel Environment Variables (Zero client key exposure!)
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { prompt, temperature = 0.5, maxTokens = 420, geminiModel = 'gemini-3.8-flash' } = req.body || {};
  if (!prompt) return res.status(400).json({ error: 'Missing prompt' });

  const groqKey = process.env.GROQ_API_KEY;
  const geminiKey = process.env.GEMINI_API_KEY;
  let lastError = 'Server API keys not configured in Vercel Environment Variables';

  // Priority 1: Groq Ultra-Fast (0.4s)
  if (groqKey) {
    try {
      const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: { Authorization: `Bearer ${groqKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: process.env.GROQ_MODEL || 'llama-3.1-8b-instant',
          messages: [{ role: 'user', content: prompt }],
          temperature,
          max_tokens: maxTokens
        })
      });
      if (r.ok) {
        const d = await r.json();
        return res.status(200).json({
          provider: 'GROQ-SERVER',
          text: d?.choices?.[0]?.message?.content || '',
          tokens: Number(d?.usage?.total_tokens || 0)
        });
      }
      lastError = `Groq HTTP ${r.status}`;
    } catch (e) {
      lastError = e.message;
    }
  }

  // Priority 2: Gemini Server Key Failover
  if (geminiKey) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(geminiModel)}:generateContent?key=${encodeURIComponent(geminiKey)}`;
      const r = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature, maxOutputTokens: maxTokens }
        })
      });
      const d = await r.json();
      if (r.ok) {
        return res.status(200).json({
          provider: 'GEMINI-SERVER',
          text: d?.candidates?.[0]?.content?.parts?.[0]?.text || '',
          tokens: Number(d?.usageMetadata?.totalTokenCount || 0)
        });
      }
      lastError = d?.error?.message || `Gemini HTTP ${r.status}`;
    } catch (e) {
      lastError = e.message;
    }
  }

  return res.status(503).json({ error: lastError });
}
