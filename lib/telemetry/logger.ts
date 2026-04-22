import { auditRepo } from "@/lib/persistence/audit-repo";
import { incrementMetric, observeDuration } from "@/lib/telemetry/metrics";

type LogLevel = "info" | "warn" | "error";

export function logEvent(args: {
  level?: LogLevel;
  event: string;
  requestId: string;
  chatId?: string | null;
  payload?: Record<string, unknown>;
  durationMs?: number;
}) {
  const level = args.level ?? "info";
  const body = {
    level,
    event: args.event,
    requestId: args.requestId,
    chatId: args.chatId ?? null,
    timestamp: new Date().toISOString(),
    ...(args.payload ?? {})
  };

  if (level === "error") {
    console.error(JSON.stringify(body));
    incrementMetric("errors_total");
  } else {
    console.log(JSON.stringify(body));
  }

  if (typeof args.durationMs === "number") {
    observeDuration(`${args.event}_duration_ms`, args.durationMs);
  }

  incrementMetric(`event_${args.event}`);
  auditRepo.write({
    requestId: args.requestId,
    chatId: args.chatId,
    eventType: args.event,
    payload: body
  });
}
