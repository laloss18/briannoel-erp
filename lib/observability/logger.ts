import type { NextRequest } from "next/server";

type LogLevel = "info" | "warn" | "error";

const REDACTED_KEYS = new Set([
  "password",
  "temporarypassword",
  "newpassword",
  "token",
  "access_token",
  "refresh_token",
  "authorization",
  "cookie",
  "set-cookie",
  "secret",
  "service_role_key",
  "apikey",
]);

const PARTIAL_MASK_KEYS = new Set(["email", "phone", "telefono", "cedula", "documento"]);

function maskStringValue(key: string, value: string): string {
  const lower = key.toLowerCase();
  if (lower === "email") {
    const [local, domain] = value.split("@");
    if (!domain) return "[REDACTED]";
    const prefix = local.slice(0, 2);
    return `${prefix}***@${domain}`;
  }
  if (value.length <= 4) return "****";
  return `${value.slice(0, 2)}***${value.slice(-2)}`;
}

function sanitizeValue(value: unknown, depth = 0): unknown {
  if (depth > 5) return "[TRUNCATED]";
  if (value === null || value === undefined) return value;
  if (value instanceof Error) {
    return {
      name: value.name,
      message: value.message,
    };
  }
  if (Array.isArray(value)) {
    return value.slice(0, 50).map((item) => sanitizeValue(item, depth + 1));
  }
  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      const lower = k.toLowerCase();
      if (REDACTED_KEYS.has(lower)) {
        out[k] = "[REDACTED]";
      } else if (PARTIAL_MASK_KEYS.has(lower) && typeof v === "string") {
        out[k] = maskStringValue(lower, v);
      } else {
        out[k] = sanitizeValue(v, depth + 1);
      }
    }
    return out;
  }
  return value;
}

export function getRequestId(request?: NextRequest): string {
  const existing = request?.headers.get("x-request-id")?.trim();
  if (existing && existing.length <= 128) {
    return existing;
  }
  return crypto.randomUUID();
}

function emit(
  level: LogLevel,
  event: string,
  meta: Record<string, unknown> = {},
): void {
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    event,
    ...(sanitizeValue(meta) as Record<string, unknown>),
  };

  const serialized = JSON.stringify(entry);
  if (level === "error") {
    console.error(serialized);
  } else if (level === "warn") {
    console.warn(serialized);
  } else {
    console.info(serialized);
  }
}

export function logInfo(event: string, meta?: Record<string, unknown>): void {
  emit("info", event, meta);
}

export function logWarn(event: string, meta?: Record<string, unknown>): void {
  emit("warn", event, meta);
}

export function logError(event: string, meta?: Record<string, unknown>): void {
  emit("error", event, meta);
}
