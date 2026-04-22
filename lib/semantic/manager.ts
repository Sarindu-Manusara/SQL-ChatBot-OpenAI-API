import { env } from "@/lib/config/env";
import { getOpenAIClient, hasOpenAIKey } from "@/lib/openai/client";
import { FileVectorAdapter } from "@/lib/semantic/file-adapter";
import { InMemoryVectorAdapter } from "@/lib/semantic/in-memory-adapter";
import { SemanticDocument, SemanticSearchFilters, VectorAdapter } from "@/lib/semantic/types";

const adapter: VectorAdapter =
  env.SEMANTIC_STORE === "memory"
    ? new InMemoryVectorAdapter()
    : new FileVectorAdapter(env.SEMANTIC_STORE_PATH);

export function getSemanticAdapter() {
  return adapter;
}

export async function embedText(text: string) {
  if (!hasOpenAIKey()) {
    throw new Error("Semantic search requires OPENAI_API_KEY for embeddings.");
  }

  const openai = getOpenAIClient();
  const response = await openai.embeddings.create({
    model: env.OPENAI_EMBEDDING_MODEL,
    input: text
  });

  return response.data[0]?.embedding ?? [];
}

export async function semanticSearch(query: string, filters?: SemanticSearchFilters) {
  const queryVector = await embedText(query);
  return adapter.search(queryVector, {
    topK: env.SEMANTIC_SOURCE_LIMIT,
    ...filters
  });
}

export async function upsertSemanticDocuments(documents: SemanticDocument[]) {
  return adapter.upsert(documents);
}

export async function semanticStoreStatus() {
  return {
    enabled: env.SEMANTIC_SEARCH_ENABLED,
    backend: env.SEMANTIC_STORE,
    documentCount: await adapter.count()
  };
}
