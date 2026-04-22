import os from "os";
import path from "path";
import { beforeEach, describe, expect, it, vi } from "vitest";

describe("chatRepo", () => {
  beforeEach(() => {
    process.env.APP_SQLITE_PATH = path.join(os.tmpdir(), `sqlchat-test-${Date.now()}.db`);
    vi.resetModules();
  });

  it("creates chats and persists messages", async () => {
    const { chatRepo } = await import("@/lib/persistence/chat-repo");
    const chat = chatRepo.createChat("Persistence test");
    chatRepo.addMessage({
      chatId: chat.id,
      role: "user",
      content: "Hello"
    });

    const messages = chatRepo.listMessages(chat.id);
    expect(messages).toHaveLength(1);
    expect(messages[0]?.content).toBe("Hello");
  });
});
