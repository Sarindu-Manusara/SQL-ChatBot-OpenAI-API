import { getDataCatalog, getJoinsConfig, getMetricsConfig } from "@/lib/catalog/loader";
import { env } from "@/lib/config/env";
import { QueryPlan, queryPlanSchema } from "@/lib/db/query-plan";
import { executeDemoQuery } from "@/lib/db/demo-executor";
import { compileQueryPlanToSql } from "@/lib/db/sql-compiler";
import { executeSql, testMssqlConnection } from "@/lib/db/mssql";
import { cache } from "@/lib/cache/cache-manager";
import { logEvent } from "@/lib/telemetry/logger";
import { incrementMetric } from "@/lib/telemetry/metrics";
import { DataCatalog } from "@/lib/catalog/types";
import { guardReadOnlySql } from "@/lib/security/sql-guard";
import { getDemoData } from "@/lib/db/demo-data";

function cacheKeyForPlan(plan: QueryPlan) {
  return `query:${JSON.stringify(plan)}`;
}

export async function runReadonlyPlan(args: {
  plan: QueryPlan;
  requestId: string;
  chatId?: string | null;
}) {
  const plan = queryPlanSchema.parse(args.plan);
  const cacheKey = cacheKeyForPlan(plan);
  const cached = await cache.get<Record<string, unknown>>(cacheKey);

  if (cached) {
    incrementMetric("cache_hits_total");
    return {
      ...cached,
      cacheStatus: "hit" as const
    };
  }

  incrementMetric("cache_misses_total");
  const [catalog, metricsConfig, joinsConfig] = await Promise.all([
    getDataCatalog(),
    getMetricsConfig(),
    getJoinsConfig()
  ]);

  const startedAt = Date.now();

  if (env.DEMO_MODE) {
    const demoResult = executeDemoQuery(plan, catalog, metricsConfig, joinsConfig);
    const payload = {
      rows: demoResult.rows,
      rowCount: demoResult.rowCount,
      sql: demoResult.sql,
      params: demoResult.params,
      sources: demoResult.sources,
      durationMs: Date.now() - startedAt
    };
    await cache.set(cacheKey, payload);
    logEvent({
      event: "sql_execution",
      requestId: args.requestId,
      chatId: args.chatId,
      durationMs: payload.durationMs,
      payload: {
        source: "demo",
        rowCount: payload.rowCount,
        sql: payload.sql
      }
    });
    return {
      ...payload,
      cacheStatus: "miss" as const
    };
  }

  const compiled = compileQueryPlanToSql(plan, catalog, metricsConfig, joinsConfig);
  const result = await executeSql(compiled.sql, compiled.params);

  const payload = {
    rows: result.rows,
    rowCount: result.rows.length,
    sql: compiled.sql,
    params: compiled.params,
    sources: compiled.sources,
    durationMs: result.durationMs
  };

  await cache.set(cacheKey, payload);
  logEvent({
    event: "sql_execution",
    requestId: args.requestId,
    chatId: args.chatId,
    durationMs: result.durationMs,
    payload: {
      source: "mssql",
      rowCount: result.rows.length,
      sql: compiled.sql
    }
  });

  return {
    ...payload,
    cacheStatus: "miss" as const
  };
}

export async function runWhitelistedRawSql(args: {
  rawSql: string;
  requestId: string;
  chatId?: string | null;
}) {
  const catalog = await getDataCatalog();
  guardReadOnlySql(args.rawSql, catalog);

  if (env.DEMO_MODE) {
    throw new Error("Raw SQL execution is not supported in demo mode.");
  }

  const result = await executeSql(args.rawSql, []);
  logEvent({
    event: "raw_sql_execution",
    requestId: args.requestId,
    chatId: args.chatId,
    durationMs: result.durationMs,
    payload: {
      rowCount: result.rows.length,
      sql: args.rawSql
    }
  });

  return {
    rows: result.rows,
    rowCount: result.rows.length,
    durationMs: result.durationMs,
    sql: args.rawSql
  };
}

export async function getSchemaSample(sourceName: string) {
  const catalog = await getDataCatalog();
  const source = catalog.sources.find((item) => item.name === sourceName && item.allowed);
  if (!source) {
    throw new Error(`Source "${sourceName}" is not allowed.`);
  }

  const selectableColumns = source.columns.filter((column) => column.selectable).slice(0, 6);
  if (env.DEMO_MODE) {
    const sample = (getDemoData()[sourceName] ?? []).slice(0, 3);
    return {
      source: sourceName,
      columns: selectableColumns,
      sample
    };
  }

  const quotedColumns = selectableColumns.map((column) => `[${column.name}]`).join(", ");
  const quotedSource = source.name
    .split(".")
    .map((part) => `[${part.replace(/]/g, "")}]`)
    .join(".");
  const result = await executeSql(`SELECT TOP (3) ${quotedColumns} FROM ${quotedSource}`, []);
  return {
    source: sourceName,
    columns: selectableColumns,
    sample: result.rows
  };
}

export async function testDatabaseConnection() {
  if (env.DEMO_MODE) {
    return {
      ok: true,
      mode: "demo"
    };
  }

  const ok = await testMssqlConnection();
  return {
    ok,
    mode: "mssql"
  };
}

export async function readCatalogStatus() {
  const catalog = await getDataCatalog();
  return {
    sourceCount: catalog.sources.length,
    allowedSourceCount: catalog.sources.filter((source) => source.allowed).length
  };
}

export async function catalogForPrompt() {
  const catalog = await getDataCatalog();
  return compactCatalogForModel(catalog);
}

function compactCatalogForModel(catalog: DataCatalog) {
  return catalog.sources
    .filter((source) => source.allowed)
    .map((source) => ({
      name: source.name,
      description: source.description,
      defaultDateColumn: source.defaultDateColumn,
      synonyms: source.synonyms,
      columns: source.columns.map((column) => ({
        name: column.name,
        description: column.description,
        groupable: column.groupable,
        filterable: column.filterable,
        semanticEnabled: column.semanticEnabled ?? false
      })),
      examples: source.businessQuestions.slice(0, 3)
    }));
}
