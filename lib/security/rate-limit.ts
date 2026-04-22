import { LRUCache } from "lru-cache";
import { env } from "@/lib/config/env";

interface RateLimitBucket {
  count: number;
  resetAt: number;
}

const buckets = new LRUCache<string, RateLimitBucket>({
  max: 5000,
  ttl: env.RATE_LIMIT_WINDOW_MS
});

export function assertWithinRateLimit(key: string) {
  const now = Date.now();
  const bucket = buckets.get(key);

  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, {
      count: 1,
      resetAt: now + env.RATE_LIMIT_WINDOW_MS
    });
    return {
      allowed: true,
      remaining: env.RATE_LIMIT_MAX_REQUESTS - 1
    };
  }

  if (bucket.count >= env.RATE_LIMIT_MAX_REQUESTS) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterMs: bucket.resetAt - now
    };
  }

  bucket.count += 1;
  buckets.set(key, bucket);
  return {
    allowed: true,
    remaining: env.RATE_LIMIT_MAX_REQUESTS - bucket.count
  };
}
