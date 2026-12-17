import { randomBytes } from "node:crypto";

/**
 * Generates a 256-bit cryptographically random hexadecimal token for monitor heartbeats.
 */
export function generateSecretToken(): string {
  return randomBytes(32).toString("hex");
}
