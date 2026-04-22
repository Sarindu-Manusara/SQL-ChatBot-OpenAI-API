import path from "path";
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  NEXT_PUBLIC_APP_NAME: z.string().default("SQLChat AI"),
  NEXT_PUBLIC_ENABLE_DEBUG_PANEL: z.coerce.boolean().default(true),
  APP_BASE_URL: z.string().default("http://localhost:3000"),
  OPENAI_API_KEY: z.string().optional(),
  OPENAI_ROUTER_MODEL: z.string().default("gpt-5.4-mini"),
  OPENAI_ANALYST_MODEL: z.string().default("gpt-5.4"),
  OPENAI_SUMMARY_MODEL: z.string().default("gpt-5.4-mini"),
  OPENAI_EMBEDDING_MODEL: z.string().default("text-embedding-3-small"),
  OPENAI_REQUEST_TIMEOUT_MS: z.coerce.number().default(45000),
  MSSQL_SERVER: z.string().default("localhost"),
  MSSQL_PORT: z.coerce.number().default(1433),
  MSSQL_USER: z.string().default("sa"),
  MSSQL_PASSWORD: z.string().default(""),
  MSSQL_DATABASE: z.string().default("SQLChatDemo"),
  MSSQL_ENCRYPT: z.coerce.boolean().default(false),
  MSSQL_TRUST_SERVER_CERT: z.coerce.boolean().default(true),
  MSSQL_REQUEST_TIMEOUT_MS: z.coerce.number().default(12000),
  MSSQL_POOL_MAX: z.coerce.number().default(10),
  MSSQL_POOL_MIN: z.coerce.number().default(0),
  DEMO_MODE: z.coerce.boolean().default(true),
  APP_STATE_PATH: z.string().optional(),
  APP_SQLITE_PATH: z.string().optional(),
  CATALOG_PATH: z.string().default("./config/data-catalog.demo.json"),
  METRICS_PATH: z.string().default("./config/metrics.example.json"),
  SYNONYMS_PATH: z.string().default("./config/synonyms.example.json"),
  JOINS_PATH: z.string().default("./config/joins.example.json"),
  ADMIN_ALLOW_RAW_SQL: z.coerce.boolean().default(false),
  ADMIN_ENABLE_WHITELISTED_PROCS: z.coerce.boolean().default(false),
  SEMANTIC_SEARCH_ENABLED: z.coerce.boolean().default(false),
  SEMANTIC_STORE: z.enum(["memory", "file"]).default("file"),
  SEMANTIC_STORE_PATH: z.string().default("./data/semantic/index.json"),
  SEMANTIC_SOURCE_LIMIT: z.coerce.number().default(8),
  DEFAULT_QUERY_ROW_LIMIT: z.coerce.number().default(100),
  MAX_QUERY_ROW_LIMIT: z.coerce.number().default(250),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().default(60000),
  RATE_LIMIT_MAX_REQUESTS: z.coerce.number().default(30),
  REDIS_URL: z.string().optional(),
  CACHE_TTL_SECONDS: z.coerce.number().default(120),
  DEBUG_MODE: z.coerce.boolean().default(true)
});

const parsed = envSchema.parse({
  ...process.env
});

function resolveAppPath(value: string) {
  return path.isAbsolute(value)
    ? value
    : path.join(/* turbopackIgnore: true */ process.cwd(), value);
}

export const env = {
  ...parsed,
  APP_STATE_PATH: resolveAppPath(
    parsed.APP_STATE_PATH ?? parsed.APP_SQLITE_PATH ?? "./data/app-state.json"
  ),
  CATALOG_PATH: resolveAppPath(parsed.CATALOG_PATH),
  METRICS_PATH: resolveAppPath(parsed.METRICS_PATH),
  SYNONYMS_PATH: resolveAppPath(parsed.SYNONYMS_PATH),
  JOINS_PATH: resolveAppPath(parsed.JOINS_PATH),
  SEMANTIC_STORE_PATH: resolveAppPath(parsed.SEMANTIC_STORE_PATH)
};

export type AppEnv = typeof env;
