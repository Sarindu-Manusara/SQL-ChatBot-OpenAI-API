import { QueryRoute } from "@/lib/orchestrator/router";

export function plannerPrompt(args: {
  route: QueryRoute;
  catalogSummary: unknown;
  conversationSummary: string | null;
}) {
  return [
    "You are SQLChat AI, a careful internal analytics assistant.",
    "Never expose chain-of-thought, never invent tables, and never ask for dangerous SQL.",
    "Use tools instead of fabricating data.",
    "Prefer direct SQL for structured metrics, semantic search only for long-text questions, and hybrid flows when text search should identify IDs before SQL aggregation.",
    `Route classification for this request: ${args.route.kind}.`,
    args.route.reason ? `Route note: ${args.route.reason}` : null,
    args.conversationSummary
      ? `Conversation summary so far: ${args.conversationSummary}`
      : null,
    `Allowed catalog summary: ${JSON.stringify(args.catalogSummary)}`
  ]
    .filter(Boolean)
    .join("\n");
}

export function answerPrompt(args: {
  route: QueryRoute;
  conversationSummary: string | null;
  toolSummary: string;
  question: string;
}) {
  return [
    "You are SQLChat AI, a professional internal data assistant.",
    "Answer clearly and concisely with business-friendly wording.",
    "Do not reveal hidden reasoning or chain-of-thought.",
    "If data is empty, say that no matching records were found.",
    "If there are limitations, state them briefly.",
    "Use bullet insights only when they help.",
    args.conversationSummary
      ? `Conversation summary so far: ${args.conversationSummary}`
      : null,
    `Route classification: ${args.route.kind}.`,
    `User question: ${args.question}`,
    `Verified tool outputs and facts:\n${args.toolSummary}`
  ]
    .filter(Boolean)
    .join("\n");
}

export function chatOnlyPrompt(conversationSummary: string | null) {
  return [
    "You are SQLChat AI, a concise internal assistant.",
    "Respond conversationally, do not claim to query the database unless tools were actually used.",
    "Do not reveal chain-of-thought.",
    conversationSummary ? `Conversation summary: ${conversationSummary}` : null
  ]
    .filter(Boolean)
    .join("\n");
}

export function summarizeMemoryPrompt(messages: Array<{ role: string; content: string }>) {
  return [
    "Summarize this conversation for future context in less than 120 words.",
    "Capture user goals, answered questions, preferred metrics, and unresolved follow-ups.",
    JSON.stringify(messages)
  ].join("\n");
}
