/**
 * Environment-resilient UUID v4 generator (ADR-03).
 * Uses `crypto.randomUUID()` in secure contexts (HTTPS/localhost) and falls back
 * to RFC4122 v4 generation over plain LAN HTTP (`http://192.168.x.x`).
 */
export function generateUuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    try {
      return crypto.randomUUID();
    } catch {
      // Fall back to RFC4122 v4 below
    }
  }

  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (char) => {
    const randomNibble = (Math.random() * 16) | 0;
    const value = char === "x" ? randomNibble : (randomNibble & 0x3) | 0x8;
    return value.toString(16);
  });
}

export const safeUUID = generateUuid;
