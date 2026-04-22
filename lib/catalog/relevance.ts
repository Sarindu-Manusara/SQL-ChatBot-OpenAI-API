import { DataCatalog } from "@/lib/catalog/types";

export function rankCatalogSources(question: string, catalog: DataCatalog, max = 4) {
  const lowered = question.toLowerCase();

  return [...catalog.sources]
    .map((source) => {
      const score =
        source.synonyms.reduce(
          (total, synonym) => total + (lowered.includes(synonym.toLowerCase()) ? 4 : 0),
          0
        ) +
        source.businessQuestions.reduce(
          (total, example) =>
            total + (lowered.split(" ").some((word) => example.toLowerCase().includes(word)) ? 1 : 0),
          0
        ) +
        source.columns.reduce(
          (total, column) =>
            total +
            (lowered.includes(column.name.toLowerCase()) ||
            lowered.includes(column.description.toLowerCase())
              ? 1
              : 0),
          0
        );

      return { source, score };
    })
    .filter((entry) => entry.score > 0 || entry.source.name === catalog.defaultSource)
    .sort((a, b) => b.score - a.score)
    .slice(0, max)
    .map((entry) => entry.source);
}
