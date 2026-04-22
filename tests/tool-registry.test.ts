import { describe, expect, it } from "vitest";
import { executeToolCall } from "@/lib/tools/registry";

describe("executeToolCall", () => {
  it("runs the revenue KPI shortcut in demo mode", async () => {
    const result = (await executeToolCall(
      "get_kpi_shortcuts",
      {
        metricName: "revenue",
        datePreset: "last_month"
      },
      {
        requestId: "test-request",
        chatId: "test-chat"
      }
    )) as { rows: Array<Record<string, unknown>>; rowCount: number };

    expect(result.rowCount).toBeGreaterThan(0);
    expect(result.rows[0]).toHaveProperty("branch_name");
  });
});
