import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getRuntimeSettings, updateRuntimeSettings } from "@/lib/config/runtime-settings";

const patchSchema = z.object({
  debugMode: z.boolean().optional(),
  semanticSearchEnabled: z.boolean().optional(),
  allowRawSql: z.boolean().optional(),
  routerModel: z.string().optional(),
  analystModel: z.string().optional(),
  summaryModel: z.string().optional()
});

export const runtime = "nodejs";

export async function GET() {
  return NextResponse.json({
    settings: getRuntimeSettings()
  });
}

export async function PATCH(request: NextRequest) {
  const body = patchSchema.parse(await request.json());
  const settings = updateRuntimeSettings(body);
  return NextResponse.json({ settings });
}
