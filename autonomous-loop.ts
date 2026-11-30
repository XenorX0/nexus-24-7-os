// 24/7 Real BullMQ Worker — Self-Modify THIS Site Only + Zero Fake Data
import { Worker, Queue } from 'bullmq';
import IORedis from 'ioredis';

const connection = new IORedis(process.env.REDIS_URL || 'redis://localhost:6379', {
  maxRetriesPerRequest: null,
});

export const cycleQueue = new Queue('nexus-real-cycles', { connection });

function assertLocalSiteOnly(targetOrigin: string): void {
  const allowed = process.env.ALLOWED_SELF_MODIFY_ORIGIN;
  if (!allowed || targetOrigin !== allowed) {
    throw new Error(`SCOPE_LOCK_VIOLATION: Blocked external site target "${targetOrigin}"`);
  }
}

const worker = new Worker(
  'nexus-real-cycles',
  async (job) => {
    const { mission, rules, targetOrigin, cycle } = job.data;
    assertLocalSiteOnly(targetOrigin);

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) throw new Error('Missing real GEMINI_API_KEY in environment');

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: `Mission: ${mission}
Rules: ${(rules || []).join('; ')}` }] }]
        })
      }
    );

    if (!res.ok) throw new Error(`Gemini API HTTP ${res.status}`);
    const payload = await res.json();
    const realTokens = payload?.usageMetadata?.totalTokenCount ?? 0;

    console.log(`[NEXUS][Cycle #${cycle}] Real API call succeeded. Tokens: ${realTokens}`);

    await cycleQueue.add(
      'next-real-cycle',
      { mission, rules, targetOrigin, cycle: cycle + 1 },
      { delay: 60_000, removeOnComplete: 100 }
    );
  },
  { connection, concurrency: 1 }
);

console.log('[NEXUS] 24/7 Autonomous Worker listening on queue "nexus-real-cycles"...');
