import { NextResponse, type NextRequest } from "next/server";

export interface RateLimitConfig {
  limit: number;
  windowSeconds: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

interface MemoryBucket {
  count: number;
  resetAtMs: number;
}

const MAX_MEMORY_BUCKETS = 5000;
const memoryBuckets = new Map<string, MemoryBucket>();

export function getClientIp(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "unknown";
}

export function rateLimitExceededResponse(
  retryAfterSeconds: number,
  requestId: string,
): NextResponse {
  return NextResponse.json(
    {
      error: "Demasiadas solicitudes. Intenta nuevamente en unos segundos.",
      requestId,
    },
    {
      status: 429,
      headers: {
        "Retry-After": String(Math.max(1, retryAfterSeconds)),
        "Cache-Control": "no-store",
        "x-request-id": requestId,
      },
    },
  );
}

function checkMemoryRateLimit(key: string, config: RateLimitConfig): RateLimitResult {
  const now = Date.now();
  const windowMs = config.windowSeconds * 1000;
  const existing = memoryBuckets.get(key);

  if (!existing || existing.resetAtMs <= now) {
    if (memoryBuckets.size >= MAX_MEMORY_BUCKETS) {
      // Evict expired or oldest entries to bound memory usage
      for (const [bucketKey, bucket] of memoryBuckets.entries()) {
        if (bucket.resetAtMs <= now || memoryBuckets.size >= MAX_MEMORY_BUCKETS) {
          memoryBuckets.delete(bucketKey);
        }
        if (memoryBuckets.size < MAX_MEMORY_BUCKETS * 0.8) break;
      }
    }

    memoryBuckets.set(key, { count: 1, resetAtMs: now + windowMs });
    return {
      allowed: true,
      remaining: Math.max(0, config.limit - 1),
      retryAfterSeconds: config.windowSeconds,
    };
  }

  existing.count += 1;
  const retryAfterSeconds = Math.max(1, Math.ceil((existing.resetAtMs - now) / 1000));
  const allowed = existing.count <= config.limit;
  return {
    allowed,
    remaining: Math.max(0, config.limit - existing.count),
    retryAfterSeconds,
  };
}

async function checkUpstashRateLimit(
  key: string,
  config: RateLimitConfig,
  restUrl: string,
  restToken: string,
): Promise<RateLimitResult> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 2000);
  try {
    const cleanUrl = restUrl.replace(/\/+$/, "");
    const res = await fetch(`${cleanUrl}/pipeline`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${restToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify([
        ["INCR", key],
        ["EXPIRE", key, config.windowSeconds, "NX"],
        ["TTL", key],
      ]),
      signal: controller.signal,
      cache: "no-store",
    });

    if (!res.ok) {
      return checkMemoryRateLimit(key, config);
    }

    const data = (await res.json()) as Array<{ result?: number }>;
    const count = Number(data[0]?.result ?? 1);
    const ttlRaw = Number(data[2]?.result ?? config.windowSeconds);
    const retryAfterSeconds = ttlRaw > 0 ? ttlRaw : config.windowSeconds;

    return {
      allowed: count <= config.limit,
      remaining: Math.max(0, config.limit - count),
      retryAfterSeconds,
    };
  } catch {
    return checkMemoryRateLimit(key, config);
  } finally {
    clearTimeout(timeout);
  }
}

export async function checkRateLimit(
  key: string,
  config: RateLimitConfig,
): Promise<RateLimitResult> {
  if (process.env.NODE_ENV === "test" && process.env.ENFORCE_RATE_LIMIT_IN_TEST !== "1") {
    return {
      allowed: true,
      remaining: config.limit,
      retryAfterSeconds: config.windowSeconds,
    };
  }

  const upstashUrl = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const upstashToken = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();

  if (upstashUrl && upstashToken) {
    return checkUpstashRateLimit(`rl:${key}`, config, upstashUrl, upstashToken);
  }

  return checkMemoryRateLimit(`rl:${key}`, config);
}

export function clearMemoryRateLimitsForTest(): void {
  memoryBuckets.clear();
}
