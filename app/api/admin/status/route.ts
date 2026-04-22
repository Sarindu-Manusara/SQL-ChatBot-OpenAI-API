import { NextResponse } from "next/server";
import { env } from "@/lib/config/env";
import { getRuntimeSettings } from "@/lib/config/runtime-settings";
import { readCatalogStatus, testDatabaseConnection } from "@/lib/db/query-engine";
import { testOpenAIConnection, hasOpenAIKey } from "@/lib/openai/client";
import { semanticStoreStatus } from "@/lib/semantic/manager";

export const runtime = "nodejs";

export async function GET() {
  const runtimeSettings = getRuntimeSettings();

  const [catalogStatus, dbStatus, semanticStatus, openAiStatus] = await Promise.all([
    readCatalogStatus(),
    testDatabaseConnection(),
    semanticStoreStatus(),
    hasOpenAIKey()
      ? testOpenAIConnection(runtimeSettings.routerModel).catch((error) => ({
          ok: false,
          error: error instanceof Error ? error.message : "OpenAI test failed."
        }))
      : Promise.resolve({ ok: false, error: "OPENAI_API_KEY is not configured." })
  ]);

  return NextResponse.json({
    env: {
      nodeEnv: env.NODE_ENV,
      demoMode: env.DEMO_MODE,
      catalogPath: env.CATALOG_PATH,
      semanticEnabled: runtimeSettings.semanticSearchEnabled,
      redisConfigured: Boolean(env.REDIS_URL)
    },
    runtimeSettings,
    catalogStatus,
    dbStatus,
    semanticStatus,
    openAiStatus
  });
}
