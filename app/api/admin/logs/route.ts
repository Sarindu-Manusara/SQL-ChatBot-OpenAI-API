import { NextResponse } from "next/server";
import { auditRepo } from "@/lib/persistence/audit-repo";

export const runtime = "nodejs";

export async function GET() {
  return NextResponse.json({
    logs: auditRepo.list(200)
  });
}
