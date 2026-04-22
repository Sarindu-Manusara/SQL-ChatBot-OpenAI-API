import { describe, expect, it } from "vitest";
import demoCatalog from "@/config/data-catalog.demo.json";
import { dataCatalogSchema } from "@/lib/catalog/validator";

describe("data catalog validator", () => {
  it("accepts the demo catalog", () => {
    expect(() => dataCatalogSchema.parse(demoCatalog)).not.toThrow();
  });
});
