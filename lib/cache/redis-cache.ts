import Redis from "ioredis";

export class RedisCache {
  private readonly client: Redis;

  constructor(url: string) {
    this.client = new Redis(url, {
      lazyConnect: true,
      maxRetriesPerRequest: 1
    });
  }

  private async ensureConnection() {
    if (this.client.status === "wait") {
      await this.client.connect();
    }
  }

  async get<T>(key: string) {
    await this.ensureConnection();
    const value = await this.client.get(key);
    return value ? (JSON.parse(value) as T) : null;
  }

  async set<T>(key: string, value: T, ttlSeconds: number) {
    await this.ensureConnection();
    await this.client.set(key, JSON.stringify(value), "EX", ttlSeconds);
  }

  async delete(key: string) {
    await this.ensureConnection();
    await this.client.del(key);
  }

  async clear() {
    await this.ensureConnection();
    await this.client.flushdb();
  }
}
