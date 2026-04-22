import { NextRequest } from "next/server";
import { z } from "zod";
import { sanitizeUserMessage } from "@/lib/security/sanitize";
import { assertWithinRateLimit } from "@/lib/security/rate-limit";
import { chatRepo } from "@/lib/persistence/chat-repo";
import { orchestrateChatTurn } from "@/lib/orchestrator/engine";
import { logEvent } from "@/lib/telemetry/logger";

const requestSchema = z.object({
  chatId: z.string().optional(),
  message: z.string().min(1)
});

export const runtime = "nodejs";

function getClientKey(request: NextRequest) {
  return request.headers.get("x-forwarded-for") ?? "local-user";
}

export async function POST(request: NextRequest) {
  const parsed = requestSchema.parse(await request.json());
  const message = sanitizeUserMessage(parsed.message);
  const rateLimit = assertWithinRateLimit(getClientKey(request));

  if (!rateLimit.allowed) {
    return new Response(
      JSON.stringify({
        error: "Rate limit exceeded. Please wait and try again."
      }),
      {
        status: 429,
        headers: {
          "content-type": "application/json"
        }
      }
    );
  }

  const existingChat = parsed.chatId ? chatRepo.getChat(parsed.chatId) : null;
  const chat = existingChat ?? chatRepo.createChat("New analysis");

  chatRepo.addMessage({
    chatId: chat.id,
    role: "user",
    content: message
  });

  let turn;
  try {
    turn = await orchestrateChatTurn({
      chatId: chat.id,
      question: message
    });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unable to start the assistant turn."
      },
      { status: 500 }
    );
  }

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (payload: Record<string, unknown>) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
      };

      send({
        type: "session",
        chatId: chat.id,
        requestId: turn.requestId
      });

      send({
        type: "trace",
        trace: turn.trace,
        route: turn.route
      });

      try {
        for await (const delta of turn.assistantStream) {
          send({
            type: "delta",
            delta
          });
        }

        const finalContent = await turn.finalize();
        const assistantMessage = chatRepo.addMessage({
          chatId: chat.id,
          role: "assistant",
          content: finalContent,
          trace: turn.trace
        });

        send({
          type: "done",
          message: assistantMessage
        });
      } catch (error) {
        logEvent({
          level: "error",
          event: "chat_stream_error",
          requestId: turn.requestId,
          chatId: chat.id,
          payload: {
            error: error instanceof Error ? error.message : "Unknown stream error"
          }
        });

        send({
          type: "error",
          error:
            error instanceof Error
              ? error.message
              : "The assistant could not complete the request."
        });
      } finally {
        controller.close();
      }
    }
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive"
    }
  });
}
