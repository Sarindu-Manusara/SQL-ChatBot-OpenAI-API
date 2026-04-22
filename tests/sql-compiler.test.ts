import { describe, expect, it } from "vitest";
import demoCatalog from "@/config/data-catalog.demo.json";
import metricsConfig from "@/config/metrics.example.json";
import joinsConfig from "@/config/joins.example.json";
import { compileQueryPlanToSql } from "@/lib/db/sql-compiler";

describe("compileQueryPlanToSql", () => {
  it("compiles a parameterized aggregate query", () => {
    const compiled = compileQueryPlanToSql(
      {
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
        filters: [
          {
            source: "dbo.sales_orders",
            column: "channel",
            operator: "eq",
            value: "online"
          }
        ],
        dateRange: {
          source: "dbo.sales_orders",
          column: "order_date",
          preset: "last_month"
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
      demoCatalog,
      metricsConfig,
      joinsConfig
    );

    expect(compiled.sql).toContain("SELECT TOP (10)");
    expect(compiled.sql.includes("COUNT_BIG")).toBe(false);
    expect(compiled.sql).toContain("@p0");
    expect(compiled.params.length).toBeGreaterThan(0);
  });
});
