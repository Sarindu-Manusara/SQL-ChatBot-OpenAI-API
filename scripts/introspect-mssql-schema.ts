import fs from "fs";
import path from "path";
import { introspectSchema } from "@/lib/admin/introspection";

async function main() {
  const result = await introspectSchema();
  const outputPath = path.join(process.cwd(), "config", "data-catalog.generated.json");
  fs.writeFileSync(outputPath, JSON.stringify(result.suggestedCatalog, null, 2), "utf8");

  console.log(`Schema introspection mode: ${result.mode}`);
  console.log(`Suggested catalog written to: ${outputPath}`);
  console.log(`Discovered relationships: ${Array.isArray(result.relationships) ? result.relationships.length : 0}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
