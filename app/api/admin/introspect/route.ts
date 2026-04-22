import { NextResponse } from "next/server";
import { introspectSchema } from "@/lib/admin/introspection";

export const runtime = "nodejs";

export async function POST() {
  const result = await introspectSchema();
  return NextResponse.json(result);
}
