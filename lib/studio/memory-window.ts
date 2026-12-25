export type MemoryWindowResult = {
  allowed: boolean;
  count: number;
  limit: number;
  remaining: number;
  retryAfterSeconds: number;
  resetAtSeconds: number;
};

type WindowEntry = { count: number; expiresAtMs: number };

const MAX_WINDOWS = 2000;
const globalBuckets = globalThis as typeof globalThis & {
  __novoraStudioRateWindows?: Map<string, WindowEntry>;
};

function getBuckets(): Map<string, WindowEntry> {
  if (!globalBuckets.__novoraStudioRateWindows) {
    globalBuckets.__novoraStudioRateWindows = new Map<string, WindowEntry>();
  }
  return globalBuckets.__novoraStudioRateWindows;
}

export function resetMemoryRateLimitBuckets(): void {
  getBuckets().clear();
}

export function checkMemoryFixedWindow(input: {
  key: string;
  limit: number;
  windowSeconds: number;
  nowMs?: number;
}): MemoryWindowResult {
  const nowMs = input.nowMs ?? Date.now();
  const windowMs = Math.max(1, input.windowSeconds) * 1000;
  const buckets = getBuckets();

  // Lazy expiry cleanup when approaching capacity.
  if (buckets.size >= MAX_WINDOWS) {
    for (const [k, entry] of buckets) {
      if (entry.expiresAtMs <= nowMs) buckets.delete(k);
    }
    if (buckets.size >= MAX_WINDOWS) {
      const oldestKey = buckets.keys().next().value;
      if (oldestKey) buckets.delete(oldestKey);
    }
  }

  const current = buckets.get(input.key);
  let entry: WindowEntry;
  if (!current || current.expiresAtMs <= nowMs) {
    entry = { count: 1, expiresAtMs: nowMs + windowMs };
  } else {
    entry = { count: current.count + 1, expiresAtMs: current.expiresAtMs };
  }
  buckets.set(input.key, entry);

  const retryAfterSeconds = Math.max(1, Math.ceil((entry.expiresAtMs - nowMs) / 1000));
  const resetAtSeconds = Math.ceil(entry.expiresAtMs / 1000);
  return {
    allowed: entry.count <= input.limit,
    count: entry.count,
    limit: input.limit,
    remaining: Math.max(0, input.limit - entry.count),
    retryAfterSeconds,
    resetAtSeconds,
  };
}
