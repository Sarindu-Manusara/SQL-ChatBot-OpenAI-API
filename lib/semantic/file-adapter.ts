import fs from "fs";
import path from "path";
import { SemanticDocument, SemanticSearchFilters, VectorAdapter } from "@/lib/semantic/types";

function cosineSimilarity(left: number[], right: number[]) {
  const dot = left.reduce((total, value, index) => total + value * (right[index] ?? 0), 0);
  const leftMagnitude = Math.sqrt(left.reduce((total, value) => total + value * value, 0));
  const rightMagnitude = Math.sqrt(right.reduce((total, value) => total + value * value, 0));
  return dot / ((leftMagnitude || 1) * (rightMagnitude || 1));
}

export class FileVectorAdapter implements VectorAdapter {
  private readonly filePath: string;
  private readonly docs = new Map<string, SemanticDocument>();
  private hydrated = false;

  constructor(filePath: string) {
    this.filePath = filePath;
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
  }

  private async hydrate() {
    if (this.hydrated) {
      return;
    }
    this.hydrated = true;

    if (!fs.existsSync(this.filePath)) {
      return;
    }

    const content = fs.readFileSync(this.filePath, "utf8");
    const docs = content ? (JSON.parse(content) as SemanticDocument[]) : [];
    docs.forEach((doc) => this.docs.set(doc.id, doc));
  }

  private persist() {
    fs.writeFileSync(
      this.filePath,
      JSON.stringify([...this.docs.values()], null, 2),
      "utf8"
    );
  }

  async upsert(documents: SemanticDocument[]) {
    await this.hydrate();
    documents.forEach((doc) => this.docs.set(doc.id, doc));
    this.persist();
  }

  async search(queryVector: number[], filters?: SemanticSearchFilters) {
    await this.hydrate();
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
    await this.hydrate();
    this.docs.clear();
    this.persist();
  }

  async count() {
    await this.hydrate();
    return this.docs.size;
  }
}
