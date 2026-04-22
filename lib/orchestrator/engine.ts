import { nanoid } from "nanoid";
import { ChatMessage, QueryTrace } from "@/lib/chat/types";
import { env } from "@/lib/config/env";
import { catalogForPrompt } from "@/lib/db/query-engine";
import { getOpenAIClient } from "@/lib/openai/client";
import { answerPrompt, chatOnlyPrompt, plannerPrompt } from "@/lib/openai/prompts";
import {
  buildConversationMessages,
  loadConversationContext,
  summarizeConversationLocally
} from "@/lib/orchestrator/conversation";
import { classifyQuestion, QueryRoute } from "@/lib/orchestrator/router";
import { chatRepo } from "@/lib/persistence/chat-repo";
import { getRuntimeSettings } from "@/lib/config/runtime-settings";
import { executeToolCall, getToolsForRoute } from "@/lib/tools/registry";
import { logEvent } from "@/lib/telemetry/logger";

export interface OrchestratedTurn {
  requestId: string;
  chatId: string;
  route: QueryRoute;
  assistantStream: AsyncIterable<string>;
  trace: QueryTrace;
  finalize: () => Promise<string>;
}

function buildToolSummary(toolOutputs: Array<{ name: string; output: unknown }>) {
  return toolOutputs
    .map((entry) => `${entry.name}: ${JSON.stringify(entry.output).slice(0, 6000)}`)
    .join("\n\n");
}

async function runPlanningLoop(args: {
  requestId: string;
  chatId: string;
  question: string;
  route: QueryRoute;
  messages: Array<{ role: string; content: string }>;
  summary: string | null;
}) {
  const settings = getRuntimeSettings();
  const openai = getOpenAIClient();
  const tools = getToolsForRoute(args.route.kind);
  const toolOutputs: Array<{ name: string; output: unknown }> = [];
  const toolNames: string[] = [];

  if (!tools.length) {
    return {
      toolOutputs,
      toolNames
    };
  }

  const catalogSummary = await catalogForPrompt();
  let response: any = await openai.responses.create({
    model: settings.analystModel,
    input: [
      {
        role: "developer",
        content: plannerPrompt({
          route: args.route,
          catalogSummary,
          conversationSummary: args.summary
        })
      },
      ...args.messages,
      {
        role: "user",
        content: args.question
      }
    ] as any,
    tools,
    store: true
  } as any);

  for (let step = 0; step < 6; step += 1) {
    const functionCalls = ((response.output as any[]) ?? []).filter(
      (item) => item.type === "function_call"
    );

    if (!functionCalls.length) {
      break;
    }

    const outputs = [];
    for (const call of functionCalls) {
      const argsObject = call.arguments ? JSON.parse(call.arguments) : {};
      const output = await executeToolCall(call.name, argsObject, {
        requestId: args.requestId,
        chatId: args.chatId
      });
      toolOutputs.push({ name: call.name, output });
      toolNames.push(call.name);
      outputs.push({
        type: "function_call_output",
        call_id: call.call_id,
        output: JSON.stringify(output)
      });
      logEvent({
        event: "tool_call",
        requestId: args.requestId,
        chatId: args.chatId,
        payload: {
          toolName: call.name
        }
      });
    }

    response = await openai.responses.create({
      model: settings.analystModel,
      previous_response_id: response.id,
      input: outputs as any,
      tools,
      store: true
    } as any);
  }

  return {
    toolOutputs,
    toolNames
  };
}

async function createAnswerStream(args: {
  question: string;
  route: QueryRoute;
  summary: string | null;
  recentMessages: Array<{ role: string; content: string }>;
  toolOutputs: Array<{ name: string; output: unknown }>;
}) {
  const settings = getRuntimeSettings();
  const openai = getOpenAIClient();
  const stream = (await openai.responses.create({
    model: args.route.kind === "chat_only" ? settings.summaryModel : settings.analystModel,
    input:
      args.route.kind === "chat_only"
        ? [
            {
              role: "developer",
              content: chatOnlyPrompt(args.summary)
            },
            ...args.recentMessages,
            {
              role: "user",
              content: args.question
            }
          ] as any
        : [
            {
              role: "developer",
              content: answerPrompt({
                route: args.route,
                conversationSummary: args.summary,
                toolSummary: buildToolSummary(args.toolOutputs),
                question: args.question
              })
            }
          ] as any,
    stream: true,
    store: true
  } as any)) as unknown as AsyncIterable<any>;

  const deltas: string[] = [];

  async function* iterator() {
    for await (const event of stream) {
      if (event.type === "response.output_text.delta" && event.delta) {
        deltas.push(event.delta);
        yield event.delta;
      }
    }
  }

  return {
    stream: iterator(),
    finalize: async () => deltas.join("")
  };
}

export async function orchestrateChatTurn(args: {
  chatId: string;
  question: string;
}): Promise<OrchestratedTurn> {
  const requestId = nanoid();
  const route = classifyQuestion(args.question);
  const context = loadConversationContext(args.chatId);

  if (!context.session) {
    throw new Error("Chat session not found.");
  }

  const recentMessages = buildConversationMessages(context.recentMessages as ChatMessage[]);
  const planning = await runPlanningLoop({
    requestId,
    chatId: args.chatId,
    question: args.question,
    route,
    messages: recentMessages,
    summary: context.summary
  });

  const answerStream = await createAnswerStream({
    question: args.question,
    route,
    summary: context.summary,
    recentMessages,
    toolOutputs: planning.toolOutputs
  });

  const trace: QueryTrace = {
    route: route.kind,
    tools: planning.toolNames,
    sql:
      (planning.toolOutputs.find((item) => item.name === "run_readonly_sql")?.output as
        | { sql?: string }
        | undefined)?.sql ?? null,
    durationMs:
      (planning.toolOutputs.find((item) => item.name === "run_readonly_sql")?.output as
        | { durationMs?: number }
        | undefined)?.durationMs ?? null,
    rowCount:
      (planning.toolOutputs.find((item) => item.name === "run_readonly_sql")?.output as
        | { rowCount?: number }
        | undefined)?.rowCount ?? null,
    cacheStatus:
      (planning.toolOutputs.find((item) => item.name === "run_readonly_sql")?.output as
        | { cacheStatus?: "hit" | "miss" | "bypass" }
        | undefined)?.cacheStatus ?? null,
    sources:
      (planning.toolOutputs.find((item) => item.name === "run_readonly_sql")?.output as
        | { sources?: string[] }
        | undefined)?.sources ?? [],
    semanticHits:
      planning.toolOutputs.find((item) => item.name === "semantic_search")?.output &&
      Array.isArray(planning.toolOutputs.find((item) => item.name === "semantic_search")?.output)
        ? (
            planning.toolOutputs.find((item) => item.name === "semantic_search")!
              .output as Array<unknown>
          ).length
        : null,
    resultPreview:
      (planning.toolOutputs.find((item) => item.name === "run_readonly_sql")?.output as
        | { rows?: Array<Record<string, unknown>> }
        | undefined)?.rows?.slice(0, 25) ?? [],
    semanticPreview: (
      planning.toolOutputs.find((item) => item.name === "semantic_search")?.output as
        | Array<Record<string, unknown>>
        | undefined
    )?.slice(0, 10),
    warnings:
      route.kind === "clarification_needed"
        ? ["The request may need more detail for a precise data answer."]
        : route.kind === "unsupported"
          ? [route.reason]
          : []
  };

  return {
    requestId,
    chatId: args.chatId,
    route,
    assistantStream: answerStream.stream,
    trace,
    finalize: async () => {
      const content = await answerStream.finalize();
      const messages = chatRepo.listMessages(args.chatId);
      if (messages.length > 12) {
        chatRepo.updateSummary(args.chatId, summarizeConversationLocally(messages));
      }
      return content;
    }
  };
}
