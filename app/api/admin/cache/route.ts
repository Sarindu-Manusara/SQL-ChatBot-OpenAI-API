import { NextResponse } from "next/server";
import { cache } from "@/lib/cache/cache-manager";
import { invalidateCatalogCache } from "@/lib/catalog/loader";

export const runtime = "nodejs";

export async function POST() {
  await cache.clear();
  await invalidateCatalogCache();
  return NextResponse.json({ ok: true });
}
