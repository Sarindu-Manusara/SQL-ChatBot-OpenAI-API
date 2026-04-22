const DISALLOWED_CONTROL_CHARS = /[\u0000-\u0008\u000B-\u001F\u007F]/g;

export function sanitizeUserMessage(input: string) {
  return input
    .replace(DISALLOWED_CONTROL_CHARS, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 4000);
}

export function ensureSafeString(input: string) {
  return sanitizeUserMessage(input).replace(/[<>]/g, "");
}
