import { NextRequest, NextResponse } from "next/server";
import { chatRepo } from "@/lib/persistence/chat-repo";

export const runtime = "nodejs";

export async function GET() {
  return NextResponse.json({
    chats: chatRepo.listChats()
  });
}

export async function POST(_request: NextRequest) {
  const chat = chatRepo.createChat();
  return NextResponse.json({ chat }, { status: 201 });
}
