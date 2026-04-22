export interface SemanticDocument {
  id: string;
  content: string;
  vector: number[];
  metadata: {
    source: string;
    rowId: string;
    column: string;
    chunkIndex: number;
    updatedAt?: string;
  };
}

export interface SemanticSearchFilters {
  source?: string;
  column?: string;
  topK?: number;
}

export interface VectorAdapter {
  upsert(documents: SemanticDocument[]): Promise<void>;
  search(
    queryVector: number[],
    filters?: SemanticSearchFilters
  ): Promise<Array<SemanticDocument & { score: number }>>;
  clear(): Promise<void>;
  count(): Promise<number>;
}
