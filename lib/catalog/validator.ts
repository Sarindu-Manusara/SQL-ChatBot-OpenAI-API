import { z } from "zod";

export const catalogColumnSchema = z.object({
  name: z.string().min(1),
  dataType: z.string().min(1),
  description: z.string().min(1),
  selectable: z.boolean(),
  filterable: z.boolean(),
  groupable: z.boolean(),
  semanticEnabled: z.boolean().optional()
});

export const catalogSourceSchema = z.object({
  name: z.string().min(1),
  type: z.enum(["table", "view"]),
  allowed: z.boolean(),
  description: z.string().min(1),
  businessQuestions: z.array(z.string()),
  primaryKey: z.string().min(1),
  defaultDateColumn: z.string().optional(),
  defaultLimit: z.number().int().positive(),
  columns: z.array(catalogColumnSchema).min(1),
  semanticColumns: z.array(z.string()),
  synonyms: z.array(z.string()),
  joinHints: z.array(z.string())
});

export const dataCatalogSchema = z.object({
  version: z.number().int().positive(),
  defaultSource: z.string().optional(),
  sources: z.array(catalogSourceSchema).min(1)
});

export const metricDefinitionSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  source: z.string().min(1),
  aggregation: z.enum(["sum", "count", "avg", "min", "max"]),
  column: z.string().optional(),
  format: z.enum(["currency", "integer", "percent", "number"]).optional(),
  description: z.string().min(1)
});

export const metricsConfigSchema = z.object({
  version: z.number().int().positive(),
  metrics: z.array(metricDefinitionSchema),
  shortcuts: z.array(
    z.object({
      name: z.string().min(1),
      description: z.string().min(1),
      metricIds: z.array(z.string()),
      groupBy: z.array(z.string())
    })
  )
});

export const joinsConfigSchema = z.object({
  version: z.number().int().positive(),
  joins: z.array(
    z.object({
      id: z.string().min(1),
      leftSource: z.string().min(1),
      rightSource: z.string().min(1),
      leftColumn: z.string().min(1),
      rightColumn: z.string().min(1),
      joinType: z.enum(["inner", "left"])
    })
  )
});

export const synonymsConfigSchema = z.object({
  version: z.number().int().positive(),
  terms: z.record(z.array(z.string()))
});
