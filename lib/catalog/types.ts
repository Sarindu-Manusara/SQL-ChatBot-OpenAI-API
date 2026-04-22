export interface CatalogColumn {
  name: string;
  dataType: string;
  description: string;
  selectable: boolean;
  filterable: boolean;
  groupable: boolean;
  semanticEnabled?: boolean;
}

export interface CatalogSource {
  name: string;
  type: "table" | "view";
  allowed: boolean;
  description: string;
  businessQuestions: string[];
  primaryKey: string;
  defaultDateColumn?: string;
  defaultLimit: number;
  columns: CatalogColumn[];
  semanticColumns: string[];
  synonyms: string[];
  joinHints: string[];
}

export interface DataCatalog {
  version: number;
  defaultSource?: string;
  sources: CatalogSource[];
}

export interface MetricDefinition {
  id: string;
  label: string;
  source: string;
  aggregation: "sum" | "count" | "avg" | "min" | "max";
  column?: string;
  format?: "currency" | "integer" | "percent" | "number";
  description: string;
}

export interface MetricShortcut {
  name: string;
  description: string;
  metricIds: string[];
  groupBy: string[];
}

export interface MetricsConfig {
  version: number;
  metrics: MetricDefinition[];
  shortcuts: MetricShortcut[];
}

export interface JoinDefinition {
  id: string;
  leftSource: string;
  rightSource: string;
  leftColumn: string;
  rightColumn: string;
  joinType: "inner" | "left";
}

export interface JoinsConfig {
  version: number;
  joins: JoinDefinition[];
}

export interface SynonymsConfig {
  version: number;
  terms: Record<string, string[]>;
}
