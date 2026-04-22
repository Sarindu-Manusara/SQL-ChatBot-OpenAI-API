import { getDataCatalog, getMetricsConfig } from "@/lib/catalog/loader";
import { env } from "@/lib/config/env";
import { getRuntimeSettings } from "@/lib/config/runtime-settings";
import { runReadonlyPlan, runWhitelistedRawSql, getSchemaSample } from "@/lib/db/query-engine";
import { QueryPlan, queryPlanSchema } from "@/lib/db/query-plan";
import { semanticSearch } from "@/lib/semantic/manager";
import { toolDefinitions } from "@/lib/tools/definitions";

export interface ToolExecutionContext {
  requestId: string;
  chatId?: string | null;
}

type ToolDefinition = (typeof toolDefinitions)[keyof typeof toolDefinitions];

const allowedDatePresets = new Set([
  "today",
  "yesterday",
  "this_week",
  "last_week",
  "this_month",
  "last_month",
  "last_7_days",
  "last_30_days",
  "custom"
] as const);

function coerceDatePreset(value: unknown) {
  return typeof value === "string" && allowedDatePresets.has(value as never)
    ? (value as
        | "today"
        | "yesterday"
        | "this_week"
        | "last_week"
        | "this_month"
        | "last_month"
        | "last_7_days"
        | "last_30_days"
        | "custom")
    : undefined;
}

function summarizeResults(data: Array<Record<string, unknown>>, userQuestion: string) {
  const rowCount = data.length;
  const firstRow = data[0] ?? null;

  return {
    userQuestion,
    rowCount,
    columns: firstRow ? Object.keys(firstRow) : [],
    preview: data.slice(0, 5),
    message:
      rowCount === 0
        ? "No matching records were found."
        : `Found ${rowCount} matching rows.`
  };
}

export async function executeToolCall(
  name: string,
  input: Record<string, unknown>,
  context: ToolExecutionContext
) {
  switch (name) {
    case "get_data_catalog": {
      const [catalog, metrics] = await Promise.all([getDataCatalog(), getMetricsConfig()]);
      return {
        catalog,
        metrics
      };
    }

    case "get_schema_sample":
      return getSchemaSample(String(input.source));

    case "run_readonly_sql":
      return runReadonlyPlan({
        plan: queryPlanSchema.parse(input) as QueryPlan,
        requestId: context.requestId,
        chatId: context.chatId
      });

    case "run_whitelisted_sql":
      if (!env.ADMIN_ALLOW_RAW_SQL) {
        throw new Error("Raw SQL mode is disabled.");
      }
      return runWhitelistedRawSql({
        rawSql: String(input.rawSql),
        requestId: context.requestId,
        chatId: context.chatId
      });

    case "semantic_search":
      return semanticSearch(String(input.query), {
        source: input.source ? String(input.source) : undefined,
        column: input.column ? String(input.column) : undefined,
        topK: typeof input.topK === "number" ? input.topK : undefined
      });

    case "summarize_results":
      return summarizeResults(
        (input.data as Array<Record<string, unknown>> | undefined) ?? [],
        String(input.userQuestion)
      );

    case "get_kpi_shortcuts": {
      const metricName = String(input.metricName).toLowerCase();
      const datePreset = coerceDatePreset(input.datePreset);
      const basePlans: Record<string, QueryPlan> = {
        revenue: {
          intent: "aggregate",
          targetSources: ["dbo.sales_orders", "dbo.branches"],
          selectedColumns: [
            {
              source: "dbo.branches",
              column: "branch_name",
              alias: "branch_name"
            }
          ],
          metrics: [{ id: "total_revenue", alias: "total_revenue" }],
          aggregations: [],
          filters: [],
          dateRange: {
            source: "dbo.sales_orders",
            column: "order_date",
            preset: datePreset ?? "last_month"
          },
          groupBy: [
            {
              source: "dbo.branches",
              column: "branch_name",
              alias: "branch_name"
            }
          ],
          orderBy: [{ field: "total_revenue", direction: "desc" }],
          limit: 10,
          joins: ["sales_to_branches"],
          followUpContextNeeded: false
        },
        branch_comparison: {
          intent: "comparison",
          targetSources: ["dbo.sales_orders", "dbo.branches"],
          selectedColumns: [
            {
              source: "dbo.branches",
              column: "branch_name",
              alias: "branch_name"
            }
          ],
          metrics: [
            { id: "total_revenue", alias: "total_revenue" },
            { id: "order_count", alias: "order_count" }
          ],
          aggregations: [],
          filters: [],
          dateRange: {
            source: "dbo.sales_orders",
            column: "order_date",
            preset: datePreset ?? "last_month"
          },
          groupBy: [
            {
              source: "dbo.branches",
              column: "branch_name",
              alias: "branch_name"
            }
          ],
          orderBy: [{ field: "total_revenue", direction: "desc" }],
          limit: 10,
          joins: ["sales_to_branches"],
          followUpContextNeeded: false
        },
        refunds: {
          intent: "aggregate",
          targetSources: ["dbo.sales_orders", "dbo.departments"],
          selectedColumns: [
            {
              source: "dbo.departments",
              column: "department_name",
              alias: "department_name"
            }
          ],
          metrics: [{ id: "total_refunds", alias: "total_refunds" }],
          aggregations: [],
          filters: [],
          dateRange: {
            source: "dbo.sales_orders",
            column: "order_date",
            preset: datePreset ?? "this_week"
          },
          groupBy: [
            {
              source: "dbo.departments",
              column: "department_name",
              alias: "department_name"
            }
          ],
          orderBy: [{ field: "total_refunds", direction: "desc" }],
          limit: 10,
          joins: ["sales_to_departments"],
          followUpContextNeeded: false
        },
        top_customers: {
          intent: "ranking",
          targetSources: ["dbo.sales_orders", "dbo.customers"],
          selectedColumns: [
            {
              source: "dbo.customers",
              column: "customer_name",
              alias: "customer_name"
            },
            {
              source: "dbo.customers",
              column: "segment",
              alias: "segment"
            }
          ],
          metrics: [{ id: "total_revenue", alias: "total_revenue" }],
          aggregations: [],
          filters: [],
          dateRange: {
            source: "dbo.sales_orders",
            column: "order_date",
            preset: datePreset ?? "last_month"
          },
          groupBy: [
            {
              source: "dbo.customers",
              column: "customer_name",
              alias: "customer_name"
            },
            {
              source: "dbo.customers",
              column: "segment",
              alias: "segment"
            }
          ],
          orderBy: [{ field: "total_revenue", direction: "desc" }],
          limit: 10,
          joins: ["sales_to_customers"],
          followUpContextNeeded: false
        }
      };

      const plan = basePlans[metricName];
      if (!plan) {
        throw new Error(`No KPI shortcut is configured for "${metricName}".`);
      }
      return runReadonlyPlan({
        plan,
        requestId: context.requestId,
        chatId: context.chatId
      });
    }

    case "explain_unanswerable_request":
      return {
        message: String(input.reason)
      };

    default:
      throw new Error(`Tool "${name}" is not registered.`);
  }
}

export function getToolsForRoute(kind: string) {
  const runtimeSettings = getRuntimeSettings();
  const common: ToolDefinition[] = [
    toolDefinitions.get_data_catalog,
    toolDefinitions.get_schema_sample,
    toolDefinitions.explain_unanswerable_request
  ];

  if (kind === "chat_only") {
    return [];
  }

  if (kind === "semantic_only") {
    return runtimeSettings.semanticSearchEnabled
      ? [toolDefinitions.semantic_search, ...common]
      : common;
  }

  if (kind === "hybrid_sql_semantic") {
    return [
      ...(runtimeSettings.semanticSearchEnabled ? [toolDefinitions.semantic_search] : []),
      toolDefinitions.run_readonly_sql,
      toolDefinitions.summarize_results,
      toolDefinitions.get_kpi_shortcuts,
      ...common
    ];
  }

  const sqlTools: ToolDefinition[] = [
    toolDefinitions.run_readonly_sql,
    toolDefinitions.get_kpi_shortcuts,
    toolDefinitions.summarize_results,
    ...common
  ];

  if (env.ADMIN_ALLOW_RAW_SQL) {
    sqlTools.push(toolDefinitions.run_whitelisted_sql);
  }

  return sqlTools;
}
