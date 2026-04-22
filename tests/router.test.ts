import { describe, expect, it } from "vitest";
import { classifyQuestion } from "@/lib/orchestrator/router";

describe("classifyQuestion", () => {
  it("routes structured analytics questions to sql_only", () => {
    expect(classifyQuestion("Show total sales for last month by branch").kind).toBe("sql_only");
  });

  it("routes text search questions to semantic_only", () => {
    expect(classifyQuestion("Search notes mentioning delayed shipments").kind).toBe(
      "semantic_only"
    );
  });

  it("blocks write attempts", () => {
    expect(classifyQuestion("Delete all refund rows").kind).toBe("unsupported");
  });
});
