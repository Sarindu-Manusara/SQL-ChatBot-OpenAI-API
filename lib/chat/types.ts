export type ChatRole = "user" | "assistant" | "system";

export interface QueryTrace {
  route: string;
  tools: string[];
  sql?: string | null;
  durationMs?: number | null;
  rowCount?: number | null;
  cacheStatus?: "hit" | "miss" | "bypass" | null;
  sources?: string[];
  semanticHits?: number | null;
  resultPreview?: Array<Record<string, unknown>>;
  semanticPreview?: Array<Record<string, unknown>>;
  warnings?: string[];
}

export interface ChatMessage {
  id: string;
  chatId: string;
  role: ChatRole;
  content: string;
  createdAt: string;
  trace?: QueryTrace | null;
}

export interface ChatSession {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  pinned: boolean;
  summary: string | null;
}

export interface PromptTemplate {
  id: string;
  title: string;
  prompt: string;
  category: string;
}
