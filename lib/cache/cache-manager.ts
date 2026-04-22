import { env } from "@/lib/config/env";
import { MemoryCache } from "@/lib/cache/memory-cache";
import { RedisCache } from "@/lib/cache/redis-cache";

type CacheClient = MemoryCache | RedisCache;

const cacheClient: CacheClient = env.REDIS_URL
  ? new RedisCache(env.REDIS_URL)
  : new MemoryCache();

export const cache = {
  get: <T>(key: string) => cacheClient.get<T>(key),
  set: <T>(key: string, value: T, ttlSeconds = env.CACHE_TTL_SECONDS) =>
    cacheClient.set(key, value, ttlSeconds),
  delete: (key: string) => cacheClient.delete(key),
  clear: () => cacheClient.clear()
};
