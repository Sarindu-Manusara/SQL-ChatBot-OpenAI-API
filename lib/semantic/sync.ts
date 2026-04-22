import { createHash } from "crypto";
import { getDataCatalog } from "@/lib/catalog/loader";
import { env } from "@/lib/config/env";
import { getDemoData } from "@/lib/db/demo-data";
import { executeSql } from "@/lib/db/mssql";
import { upsertSemanticDocuments } from "@/lib/semantic/manager";
import { SemanticDocument } from "@/lib/semantic/types";

function quoteIdentifier(identifier: string) {
  return identifier
    .split(".")
    .map((part) => `[${part.replace(/]/g, "")}]`)
    .join(".");
}

function chunkText(text: string, maxLength = 420) {
  const normalized = text.trim();
  if (!normalized) {
    return [];
  }

  const chunks: string[] = [];
  let cursor = 0;
  while (cursor < normalized.length) {
    chunks.push(normalized.slice(cursor, cursor + maxLength));
    cursor += maxLength - 40;
  }
  return chunks;
}

function makeId(input: string) {
  return createHash("sha256").update(input).digest("hex");
}

export async function syncSemanticIndex() {
  const catalog = await getDataCatalog();
  const semanticSources = catalog.sources.filter((source) => source.semanticColumns.length > 0);
  const docs: SemanticDocument[] = [];

  for (const source of semanticSources) {
    const rows = env.DEMO_MODE
      ? getDemoData()[source.name] ?? []
      : (
          await executeSql(
            `SELECT ${[
              quoteIdentifier(source.primaryKey),
              ...source.semanticColumns.map(quoteIdentifier)
            ].join(", ")} FROM ${quoteIdentifier(source.name)}`,
            []
          )
        ).rows;

    for (const row of rows) {
      for (const column of source.semanticColumns) {
        const content = String((row as Record<string, unknown>)[column] ?? "").trim();
        const chunks = chunkText(content);
        chunks.forEach((chunk, chunkIndex) => {
          docs.push({
            id: makeId(`${source.name}:${row[source.primaryKey as keyof typeof row]}:${column}:${chunkIndex}`),
            content: chunk,
            vector: [],
            metadata: {
              source: source.name,
              rowId: String((row as Record<string, unknown>)[source.primaryKey]),
              column,
              chunkIndex
            }
          });
        });
      }
    }
  }

  return docs;
}
