import { OpenAI } from "openai";
import { env } from "@/lib/config/env";

let client: OpenAI | null = null;

export function hasOpenAIKey() {
  return Boolean(env.OPENAI_API_KEY);
}

export function getOpenAIClient() {
  if (!env.OPENAI_API_KEY) {
    throw new Error("OPENAI_API_KEY is not configured.");
  }

  if (!client) {
    client = new OpenAI({
      apiKey: env.OPENAI_API_KEY,
      timeout: env.OPENAI_REQUEST_TIMEOUT_MS
    });
  }

  return client;
}

export async function testOpenAIConnection(model: string) {
  const openai = getOpenAIClient();
  const response = await openai.responses.create({
    model,
    input: "Reply with the single word pong.",
    max_output_tokens: 12
  } as any);

  return {
    ok: Boolean((response as any).output_text),
    model
  };
}
