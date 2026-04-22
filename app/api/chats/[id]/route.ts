import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { chatRepo } from "@/lib/persistence/chat-repo";

const patchSchema = z.object({
  title: z.string().min(1)
});

export const runtime = "nodejs";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const chat = chatRepo.getChat(id);
  if (!chat) {
    return NextResponse.json({ error: "Chat not found." }, { status: 404 });
  }

  return NextResponse.json({
    chat,
    messages: chatRepo.listMessages(id)
  });
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const body = patchSchema.parse(await request.json());
  const chat = chatRepo.renameChat(id, body.title);
  return NextResponse.json({ chat });
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  chatRepo.deleteChat(id);
  return NextResponse.json({ ok: true });
}
