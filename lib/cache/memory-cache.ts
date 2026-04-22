import { LRUCache } from "lru-cache";

export class MemoryCache {
  private readonly store = new LRUCache<string, any>({
    max: 1000,
    ttlAutopurge: true
  });

  async get<T>(key: string) {
    return (this.store.get(key) as T | undefined) ?? null;
  }

  async set<T>(key: string, value: T, ttlSeconds: number) {
    this.store.set(key, value, {
      ttl: ttlSeconds * 1000
    });
  }

  async delete(key: string) {
    this.store.delete(key);
  }

  async clear() {
    this.store.clear();
  }
}
