export type QueryRouteKind =
  | "chat_only"
  | "sql_only"
  | "semantic_only"
  | "hybrid_sql_semantic"
  | "clarification_needed"
  | "unsupported";

export interface QueryRoute {
  kind: QueryRouteKind;
  reason: string;
}

const WRITE_INTENT = /\b(insert|update|delete|drop|alter|truncate|create|grant|revoke)\b/i;
const METRIC_WORDS =
  /\b(total|sum|revenue|refund|count|top|highest|lowest|compare|comparison|branch|department|customer|product|sales|orders)\b/i;
const TEXT_WORDS = /\b(note|notes|comment|comments|search|mentioning|incident|description|log)\b/i;
const SMALL_TALK = /\b(hello|hi|hey|thanks|thank you|who are you|what can you do)\b/i;

export function classifyQuestion(question: string): QueryRoute {
  const normalized = question.trim().toLowerCase();

  if (!normalized) {
    return {
      kind: "clarification_needed",
      reason: "The request is empty."
    };
  }

  if (WRITE_INTENT.test(normalized)) {
    return {
      kind: "unsupported",
      reason: "Write or administrative database actions are blocked."
    };
  }

  if (SMALL_TALK.test(normalized) && !METRIC_WORDS.test(normalized)) {
    return {
      kind: "chat_only",
      reason: "This looks like a normal conversational message."
    };
  }

  if (TEXT_WORDS.test(normalized) && METRIC_WORDS.test(normalized)) {
    return {
      kind: "hybrid_sql_semantic",
      reason: "The request mixes text evidence with structured metrics."
    };
  }

  if (TEXT_WORDS.test(normalized)) {
    return {
      kind: "semantic_only",
      reason: "The request appears to be searching long-form text."
    };
  }

  if (METRIC_WORDS.test(normalized)) {
    return {
      kind: "sql_only",
      reason: "The request maps well to structured reporting."
    };
  }

  if (normalized.split(/\s+/).length < 3) {
    return {
      kind: "clarification_needed",
      reason: "The request is too short to map safely."
    };
  }

  return {
    kind: "chat_only",
    reason: "No strong database intent was detected."
  };
}
