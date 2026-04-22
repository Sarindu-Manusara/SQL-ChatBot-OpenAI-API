import { NextResponse } from "next/server";
import { metricsSnapshot } from "@/lib/telemetry/metrics";

export const runtime = "nodejs";

export async function GET() {
  return NextResponse.json(metricsSnapshot());
}
