import sql, { config as SqlConfig, ConnectionPool } from "mssql";
import { env } from "@/lib/config/env";

let pool: ConnectionPool | null = null;

function createConfig(): SqlConfig {
  return {
    server: env.MSSQL_SERVER,
    port: env.MSSQL_PORT,
    user: env.MSSQL_USER,
    password: env.MSSQL_PASSWORD,
    database: env.MSSQL_DATABASE,
    options: {
      encrypt: env.MSSQL_ENCRYPT,
      trustServerCertificate: env.MSSQL_TRUST_SERVER_CERT
    },
    pool: {
      max: env.MSSQL_POOL_MAX,
      min: env.MSSQL_POOL_MIN
    },
    requestTimeout: env.MSSQL_REQUEST_TIMEOUT_MS
  };
}

export async function getMssqlPool() {
  if (pool) {
    return pool;
  }

  pool = await new sql.ConnectionPool(createConfig()).connect();
  return pool;
}

export async function executeSql(
  sqlText: string,
  params: Array<{ name: string; value: unknown }>
) {
  const activePool = await getMssqlPool();
  const request = activePool.request();

  for (const param of params) {
    request.input(param.name, param.value as never);
  }

  const startedAt = Date.now();
  const result = await request.query(sqlText);
  return {
    rows: result.recordset ?? [],
    durationMs: Date.now() - startedAt
  };
}

export async function testMssqlConnection() {
  const activePool = await getMssqlPool();
  const result = await activePool.request().query("SELECT 1 AS ok");
  return Boolean(result.recordset?.[0]?.ok);
}
