import { describe, expect, it } from "vitest";
import { InMemoryVectorAdapter } from "@/lib/semantic/in-memory-adapter";

describe("InMemoryVectorAdapter", () => {
  it("returns the closest semantic match", async () => {
    const adapter = new InMemoryVectorAdapter();
    await adapter.upsert([
      {
        id: "one",
        content: "Delayed shipment because the carrier was late.",
        vector: [1, 0],
        metadata: {
          source: "dbo.shipment_notes",
          rowId: "1",
          column: "note_text",
          chunkIndex: 0
        }
      },
      {
        id: "two",
        content: "Revenue increased in Colombo.",
        vector: [0, 1],
        metadata: {
          source: "dbo.sales_orders",
          rowId: "2",
          column: "summary",
          chunkIndex: 0
        }
      }
    ]);

    const results = await adapter.search([1, 0], { topK: 1 });
    expect(results[0]?.id).toBe("one");
  });
});
