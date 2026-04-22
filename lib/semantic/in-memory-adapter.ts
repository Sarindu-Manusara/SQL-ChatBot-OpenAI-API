import { SemanticDocument, SemanticSearchFilters, VectorAdapter } from "@/lib/semantic/types";

function cosineSimilarity(left: number[], right: number[]) {
  const dot = left.reduce((total, value, index) => total + value * (right[index] ?? 0), 0);
  const leftMagnitude = Math.sqrt(left.reduce((total, value) => total + value * value, 0));
  const rightMagnitude = Math.sqrt(right.reduce((total, value) => total + value * value, 0));
  return dot / ((leftMagnitude || 1) * (rightMagnitude || 1));
}

export class InMemoryVectorAdapter implements VectorAdapter {
  private readonly docs = new Map<string, SemanticDocument>();

  async upsert(documents: SemanticDocument[]) {
    for (const doc of documents) {
      this.docs.set(doc.id, doc);
    }
  }

  async search(queryVector: number[], filters?: SemanticSearchFilters) {
    return [...this.docs.values()]
      .filter((doc) => {
        if (filters?.source && doc.metadata.source !== filters.source) {
          return false;
        }
        if (filters?.column && doc.metadata.column !== filters.column) {
          return false;
        }
        return true;
      })
      .map((doc) => ({
        ...doc,
        score: cosineSimilarity(queryVector, doc.vector)
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, filters?.topK ?? 5);
  }

  async clear() {
    this.docs.clear();
  }

  async count() {
    return this.docs.size;
  }
}
