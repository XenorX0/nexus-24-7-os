export const telemetry = {
  totalCalls: 0,
  totalTokens: 0,
  lastLatencyMs: 0,
  lastTokPerSec: 0,
  activeEngine: 'IDLE',
  history: []
};

export function recordInferenceMetric({ engine, tokens, latencyMs }) {
  telemetry.totalCalls += 1;
  telemetry.totalTokens += tokens;
  telemetry.lastLatencyMs = Math.round(latencyMs);
  telemetry.lastTokPerSec = latencyMs > 0 ? Math.round(tokens / (latencyMs / 1000)) : 0;
  telemetry.activeEngine = engine;
  telemetry.history.unshift({ time: new Date().toTimeString().slice(0, 8), engine, tokens, latencyMs: telemetry.lastLatencyMs });
  if (telemetry.history.length > 30) telemetry.history.pop();
}
