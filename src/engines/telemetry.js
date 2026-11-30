export const telemetry = {
  totalCalls: 0,
  totalTokens: 0,
  totalLatencyMs: 0,
  lastEngine: 'Idle',
  lastTokPerSec: 0,
  fallbacks: 0,
  latencies: [],
  byEngine: {}
};

export function recordInferenceMetric({ engine, tokens, latencyMs, fallback = false }) {
  const lat = Math.max(1, Number(latencyMs) || 1);
  const tok = Math.max(0, Number(tokens) || 0);
  telemetry.totalCalls += 1;
  telemetry.totalTokens += tok;
  telemetry.totalLatencyMs += lat;
  if (fallback) telemetry.fallbacks += 1;
  telemetry.lastEngine = engine || 'Unknown';
  telemetry.lastTokPerSec = Math.round((tok / (lat / 1000)) * 10) / 10;

  telemetry.latencies.push(lat);
  if (telemetry.latencies.length > 60) telemetry.latencies.shift();

  const key = telemetry.lastEngine;
  if (!telemetry.byEngine[key]) telemetry.byEngine[key] = { calls: 0, tokens: 0, totalMs: 0 };
  telemetry.byEngine[key].calls += 1;
  telemetry.byEngine[key].tokens += tok;
  telemetry.byEngine[key].totalMs += lat;
}

export function getTelemetrySummary() {
  const avgLatencyMs = telemetry.totalCalls ? Math.round(telemetry.totalLatencyMs / telemetry.totalCalls) : 0;
  const avgTokPerSec = telemetry.totalLatencyMs > 0
    ? Math.round((telemetry.totalTokens / (telemetry.totalLatencyMs / 1000)) * 10) / 10
    : 0;
  const sorted = [...telemetry.latencies].sort((a, b) => a - b);
  const p95LatencyMs = sorted.length ? Math.round(sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))]) : 0;
  return {
    totalCalls: telemetry.totalCalls,
    totalTokens: telemetry.totalTokens,
    avgLatencyMs,
    p95LatencyMs,
    avgTokPerSec,
    lastEngine: telemetry.lastEngine,
    lastTokPerSec: telemetry.lastTokPerSec,
    fallbacks: telemetry.fallbacks
  };
}
