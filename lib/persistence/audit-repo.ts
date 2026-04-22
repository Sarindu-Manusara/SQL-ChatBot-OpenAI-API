import { nanoid } from "nanoid";
import { mutateAppState, PersistedQueryLog, readAppState } from "@/lib/persistence/sqlite";

export interface AuditLog {
  id: string;
  requestId: string;
  chatId?: string | null;
  eventType: string;
  payload: Record<string, unknown>;
  createdAt: string;
}

export const auditRepo = {
  write(entry: {
    requestId: string;
    chatId?: string | null;
    eventType: string;
    payload: Record<string, unknown>;
  }) {
    const log: PersistedQueryLog = {
      id: nanoid(),
      requestId: entry.requestId,
      chatId: entry.chatId ?? null,
      eventType: entry.eventType,
      payloadJson: JSON.stringify(entry.payload),
      createdAt: new Date().toISOString()
    };

    mutateAppState((state) => {
      state.queryLogs.unshift(log);
      state.queryLogs = state.queryLogs.slice(0, 1000);
    });
  },

  list(limit = 100): AuditLog[] {
    return readAppState()
      .queryLogs.slice(0, limit)
      .map((row) => ({
        id: row.id,
        requestId: row.requestId,
        chatId: row.chatId,
        eventType: row.eventType,
        payload: JSON.parse(row.payloadJson),
        createdAt: row.createdAt
      }));
  }
};
