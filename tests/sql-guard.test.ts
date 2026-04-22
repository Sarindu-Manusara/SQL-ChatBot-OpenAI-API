import { describe, expect, it } from "vitest";
import demoCatalog from "@/config/data-catalog.demo.json";
import { guardReadOnlySql } from "@/lib/security/sql-guard";

describe("guardReadOnlySql", () => {
  it("allows a simple select", () => {
    expect(() =>
      guardReadOnlySql("SELECT TOP 5 * FROM dbo.sales_orders", demoCatalog)
    ).not.toThrow();
  });

  it("blocks destructive sql", () => {
    expect(() =>
      guardReadOnlySql("DELETE FROM dbo.sales_orders", demoCatalog)
    ).toThrow();
  });

  it("blocks multi-statement batches", () => {
    expect(() =>
      guardReadOnlySql("SELECT * FROM dbo.sales_orders; SELECT * FROM dbo.branches", demoCatalog)
    ).toThrow();
  });
});
