import fs from "fs";
import {
  DataCatalog,
  JoinsConfig,
  MetricsConfig,
  SynonymsConfig
} from "@/lib/catalog/types";
import {
  dataCatalogSchema,
  joinsConfigSchema,
  metricsConfigSchema,
  synonymsConfigSchema
} from "@/lib/catalog/validator";
import { env } from "@/lib/config/env";
import { cache } from "@/lib/cache/cache-manager";

async function loadJsonFile<T>(key: string, filePath: string, parser: (value: unknown) => T) {
  const cached = await cache.get<T>(key);
  if (cached) {
    return cached;
  }

  const json = JSON.parse(fs.readFileSync(filePath, "utf8")) as unknown;
  const parsed = parser(json);
  await cache.set(key, parsed, env.CACHE_TTL_SECONDS);
  return parsed;
}

export function invalidateCatalogCache() {
  return Promise.all([
    cache.delete("catalog:data"),
    cache.delete("catalog:metrics"),
    cache.delete("catalog:synonyms"),
    cache.delete("catalog:joins")
  ]);
}

export async function getDataCatalog(): Promise<DataCatalog> {
  return loadJsonFile("catalog:data", env.CATALOG_PATH, (value) =>
    dataCatalogSchema.parse(value)
  );
}

export async function getMetricsConfig(): Promise<MetricsConfig> {
  return loadJsonFile("catalog:metrics", env.METRICS_PATH, (value) =>
    metricsConfigSchema.parse(value)
  );
}

export async function getSynonymsConfig(): Promise<SynonymsConfig> {
  return loadJsonFile("catalog:synonyms", env.SYNONYMS_PATH, (value) =>
    synonymsConfigSchema.parse(value)
  );
}

export async function getJoinsConfig(): Promise<JoinsConfig> {
  return loadJsonFile("catalog:joins", env.JOINS_PATH, (value) =>
    joinsConfigSchema.parse(value)
  );
}
