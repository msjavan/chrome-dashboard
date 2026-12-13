export const MONITOR_WINDOW = 24 * 60 * 60 * 1000;
export const monitorCutoff = (now = Date.now()) => now - MONITOR_WINDOW;

export function recentMonitorSamples(samples, now = Date.now()) {
  const cutoff = monitorCutoff(now);
  return samples.filter(sample => Number.isFinite(sample.at) && sample.at >= cutoff);
}

export function monitorBuckets(samples, now = Date.now()) {
  const hour = MONITOR_WINDOW / 24;
  const cutoff = monitorCutoff(now);
  const buckets = Array.from({length:24}, (_, index) => ({
    from:cutoff + index * hour, to:cutoff + (index + 1) * hour, count:0, state:"idle",
  }));
  const rank = {idle:0, online:1, limited:2, slow:2, offline:3};
  for (const sample of samples) {
    if (!Number.isFinite(sample.at) || sample.at < cutoff || sample.at > now) continue;
    const bucket = buckets[Math.min(23, Math.floor((sample.at - cutoff) / hour))];
    const state = {up:"online",down:"offline"}[sample.state] || sample.state;
    if (rank[state] > rank[bucket.state]) bucket.state = state;
    bucket.count++;
  }
  return buckets;
}
