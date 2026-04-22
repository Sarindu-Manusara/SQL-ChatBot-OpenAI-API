import { z } from "zod";

const primitiveValueSchema = z.union([z.string(), z.number(), z.boolean()]);

export const columnRefSchema = z.object({
  source: z.string().min(1),
  column: z.string().min(1),
  alias: z.string().optional()
});

export const orderBySchema = z.object({
  field: z.string().min(1),
  direction: z.enum(["asc", "desc"]).default("desc")
});

export const filterSchema = z.object({
  source: z.string().min(1),
  column: z.string().min(1),
  operator: z.enum([
    "eq",
    "neq",
    "gt",
    "gte",
    "lt",
    "lte",
    "in",
    "like",
    "between",
    "is_null",
    "not_null"
  ]),
  value: z.union([primitiveValueSchema, z.array(primitiveValueSchema)]).optional(),
  value2: primitiveValueSchema.optional()
});

export const aggregationSchema = z.object({
  source: z.string().min(1),
  column: z.string().min(1).optional(),
  function: z.enum(["sum", "count", "avg", "min", "max"]),
  alias: z.string().min(1)
});

export const metricRefSchema = z.object({
  id: z.string().min(1),
  alias: z.string().optional()
});

export const dateRangeSchema = z.object({
  source: z.string().min(1),
  column: z.string().min(1),
  preset: z
    .enum([
      "today",
      "yesterday",
      "this_week",
      "last_week",
      "this_month",
      "last_month",
      "last_7_days",
      "last_30_days",
      "custom"
    ])
    .optional(),
  start: z.string().optional(),
  end: z.string().optional()
});

export const semanticSearchSpecSchema = z.object({
  source: z.string().min(1),
  column: z.string().min(1),
  idColumn: z.string().optional(),
  query: z.string().min(2),
  topK: z.number().int().min(1).max(20).default(5)
});

export const queryPlanSchema = z.object({
  intent: z.enum([
    "lookup",
    "aggregate",
    "trend",
    "comparison",
    "ranking",
    "semantic_search",
    "hybrid",
    "explanation"
  ]),
  targetSources: z.array(z.string()).min(1),
  selectedColumns: z.array(columnRefSchema).default([]),
  metrics: z.array(metricRefSchema).default([]),
  aggregations: z.array(aggregationSchema).default([]),
  filters: z.array(filterSchema).default([]),
  dateRange: dateRangeSchema.optional(),
  groupBy: z.array(columnRefSchema).default([]),
  orderBy: z.array(orderBySchema).default([]),
  limit: z.number().int().min(1).max(250).default(50),
  joins: z.array(z.string()).default([]),
  comparisonMode: z.string().optional(),
  followUpContextNeeded: z.boolean().default(false),
  semantic: semanticSearchSpecSchema.optional()
});

export type QueryPlan = z.infer<typeof queryPlanSchema>;
export type QueryFilter = z.infer<typeof filterSchema>;
export type ColumnRef = z.infer<typeof columnRefSchema>;
