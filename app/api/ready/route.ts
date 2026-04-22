import { NextResponse } from "next/server";
import { getDataCatalog } from "@/lib/catalog/loader";
import { hasOpenAIKey } from "@/lib/openai/client";
import { testDatabaseConnection } from "@/lib/db/query-engine";

export const runtime = "nodejs";

export async function GET() {
  try {
    const [catalog, dbStatus] = await Promise.all([
      getDataCatalog(),
      testDatabaseConnection()
    ]);

    const ready = Boolean(catalog.sources.length) && Boolean(dbStatus.ok) && hasOpenAIKey();

    return NextResponse.json(
      {
        ready,
        openAiConfigured: hasOpenAIKey(),
        database: dbStatus
      },
      {
        status: ready ? 200 : 503
      }
    );
  } catch (error) {
    return NextResponse.json(
      {
        ready: false,
        error: error instanceof Error ? error.message : "Readiness check failed."
      },
      { status: 503 }
    );
  }
}
