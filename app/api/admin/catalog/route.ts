import fs from "fs";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { env } from "@/lib/config/env";
import { invalidateCatalogCache } from "@/lib/catalog/loader";
import { dataCatalogSchema } from "@/lib/catalog/validator";

const updateSchema = z.object({
  content: z.string().min(2)
});

export const runtime = "nodejs";

export async function GET() {
  const content = fs.readFileSync(env.CATALOG_PATH, "utf8");
  return NextResponse.json({
    path: env.CATALOG_PATH,
    content
  });
}

export async function PUT(request: NextRequest) {
  const body = updateSchema.parse(await request.json());
  const parsed = dataCatalogSchema.parse(JSON.parse(body.content));
  fs.writeFileSync(env.CATALOG_PATH, JSON.stringify(parsed, null, 2), "utf8");
  await invalidateCatalogCache();
  return NextResponse.json({ ok: true });
}
