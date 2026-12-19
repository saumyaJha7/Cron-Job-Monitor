/**
 * Redacts heartbeat tokens, MongoDB URIs, and Redis URIs from log strings.
 */
export function redactSensitive(message: string): string {
  return message
    .replace(/\b[a-f0-9]{64}\b/gi, "[REDACTED]")
    .replace(/mongodb(\+srv)?:\/\/[^\s]+/gi, "[REDACTED_URI]")
    .replace(/rediss?:\/\/[^\s]+/gi, "[REDACTED_URI]");
}

/**
 * Normalizes a configured origin string by removing trailing slashes.
 */
export function normalizeOrigin(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) {
    return "";
  }
  try {
    return new URL(trimmed).origin;
  } catch {
    return trimmed.replace(/\/+$/, "");
  }
}
