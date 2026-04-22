import os from "os";
import path from "path";
import { beforeEach, describe, expect, it, vi } from "vitest";

describe("API routes", () => {
  beforeEach(() => {
    process.env.APP_SQLITE_PATH = path.join(os.tmpdir(), `sqlchat-route-${Date.now()}.db`);
    vi.resetModules();
  });

  it("returns a healthy status", async () => {
    const { GET } = await import("@/app/api/health/route");
    const response = await GET();
    const body = await response.json();

    expect(body.ok).toBe(true);
  });

  it("creates a chat session", async () => {
    const { POST } = await import("@/app/api/chats/route");
    const response = await POST({} as never);
    const body = await response.json();

    expect(body.chat.id).toBeTruthy();
  });
});
