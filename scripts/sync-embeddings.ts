import { embedText, upsertSemanticDocuments } from "@/lib/semantic/manager";
import { syncSemanticIndex } from "@/lib/semantic/sync";

async function main() {
  const docs = await syncSemanticIndex();
  const embeddedDocs = [];

  for (const doc of docs) {
    const vector = await embedText(doc.content);
    embeddedDocs.push({
      ...doc,
      vector
    });
    process.stdout.write(`Embedded ${embeddedDocs.length}/${docs.length}\r`);
  }

  await upsertSemanticDocuments(embeddedDocs);
  console.log(`\nSynced ${embeddedDocs.length} semantic chunks.`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
