import { describe, expect, it } from "vitest";
import { queryPlanSchema } from "@/lib/db/query-plan";

describe("query plan schema", () => {
  it("parses a valid aggregate plan", () => {
    const plan = queryPlanSchema.parse({
      intent: "aggregate",
      targetSources: ["dbo.sales_orders"],
      metrics: [{ id: "total_revenue" }],
      limit: 10
    });

    expect(plan.limit).toBe(10);
  });

  it("rejects excessive limits", () => {
    expect(() =>
      queryPlanSchema.parse({
        intent: "aggregate",
        targetSources: ["dbo.sales_orders"],
        limit: 500
      })
    ).toThrow();
  });
});
