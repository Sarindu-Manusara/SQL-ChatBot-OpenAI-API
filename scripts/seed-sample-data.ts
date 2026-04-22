import fs from "fs";
import path from "path";

function resolveDbPath() {
  const configured = process.env.APP_SQLITE_PATH ?? "./data/app.db";
  return path.isAbsolute(configured) ? configured : path.join(process.cwd(), configured);
}

function removeIfExists(filePath: string) {
  if (fs.existsSync(filePath)) {
    fs.rmSync(filePath, { force: true });
  }
}

async function main() {
  const dbPath = resolveDbPath();
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  removeIfExists(dbPath);
  removeIfExists(`${dbPath}-wal`);
  removeIfExists(`${dbPath}-shm`);

  const { chatRepo } = await import("@/lib/persistence/chat-repo");

  const revenueChat = chatRepo.createChat("Revenue by branch");
  chatRepo.addMessage({
    chatId: revenueChat.id,
    role: "user",
    content: "Show total sales for last month by branch."
  });
  chatRepo.addMessage({
    chatId: revenueChat.id,
    role: "assistant",
    content:
      "Last month, Colombo Central led branch revenue in the demo dataset. Open the debug panel to inspect the compiled SQL and preview rows.",
    trace: {
      route: "sql_only",
      tools: ["get_kpi_shortcuts"],
      rowCount: 3,
      cacheStatus: "miss",
      sources: ["dbo.sales_orders", "dbo.branches"],
      warnings: []
    }
  });

  const hybridChat = chatRepo.createChat("Shipment delays");
  chatRepo.addMessage({
    chatId: hybridChat.id,
    role: "user",
    content: "Find shipment delay notes from last week and summarize the branches most affected."
  });
  chatRepo.addMessage({
    chatId: hybridChat.id,
    role: "assistant",
    content:
      "The strongest delay signals in the demo notes are concentrated in Colombo Central, with additional cases in Galle South and Kandy Hub.",
    trace: {
      route: "hybrid_sql_semantic",
      tools: ["semantic_search", "run_readonly_sql"],
      rowCount: 3,
      semanticHits: 3,
      cacheStatus: "miss",
      sources: ["dbo.shipment_notes", "dbo.branches"],
      warnings: []
    }
  });

  console.log(`Seeded sample chats into ${dbPath}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
