import { NextResponse, type NextRequest } from "next/server";

const ALLOWED_FETCH_SITES = new Set(["same-origin", "none"]);

export interface SameOriginOptions {
  /** Require Content-Type: application/json (default: true for POST/PATCH/PUT). */
  requireJson?: boolean;
}

/**
 * Resolves the canonical origin for the incoming request, accounting for
 * reverse proxies (Vercel / load balancers) that set x-forwarded-host/proto.
 */
function resolveExpectedOrigin(request: NextRequest): string {
  const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  if (forwardedHost && forwardedProto) {
    return `${forwardedProto}://${forwardedHost}`;
  }
  return request.nextUrl.origin;
}

/**
 * Server-side CSRF + Fetch Metadata guard for cookie-authenticated API mutations.
 * Must run BEFORE authentication/authorization checks so cross-site probes
 * receive an immediate 403 without timing/session oracle leakage.
 */
export function assertSameOriginMutation(
  request: NextRequest,
  options: SameOriginOptions = {},
): NextResponse | null {
  const method = request.method.toUpperCase();
  const requireJson =
    options.requireJson ?? (method === "POST" || method === "PATCH" || method === "PUT");

  const forbidden = (reason: string): NextResponse =>
    NextResponse.json(
      { error: reason },
      {
        status: 403,
        headers: {
          "Cache-Control": "no-store",
          Vary: "Sec-Fetch-Dest, Sec-Fetch-Mode, Sec-Fetch-Site",
        },
      },
    );

  // 1. Fetch Metadata check (blocks cross-site & untrusted same-site subdomain requests)
  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite && !ALLOWED_FETCH_SITES.has(fetchSite.toLowerCase())) {
    return forbidden("Solicitud rechazada por política de origen.");
  }

  // 2. Origin / Referer strict equality check
  const expectedOrigin = resolveExpectedOrigin(request);
  const originHeader = request.headers.get("origin");
  if (originHeader) {
    if (originHeader !== expectedOrigin) {
      return forbidden("Origen de solicitud no autorizado.");
    }
  } else {
    const refererHeader = request.headers.get("referer");
    if (refererHeader) {
      try {
        if (new URL(refererHeader).origin !== expectedOrigin) {
          return forbidden("Referrer de solicitud no autorizado.");
        }
      } catch {
        return forbidden("Referrer de solicitud inválido.");
      }
    } else if (process.env.NODE_ENV === "production") {
      // In production browsers always send Origin or Sec-Fetch-Site on same-origin mutations
      return forbidden("Falta cabecera de origen en la solicitud.");
    }
  }

  // 3. Enforce application/json on body-bearing mutations to block simple form CSRF
  if (requireJson) {
    const contentType = request.headers.get("content-type")?.toLowerCase() ?? "";
    if (!contentType.startsWith("application/json")) {
      return NextResponse.json(
        { error: "Se requiere Content-Type: application/json." },
        {
          status: 415,
          headers: {
            "Cache-Control": "no-store",
            Vary: "Sec-Fetch-Dest, Sec-Fetch-Mode, Sec-Fetch-Site",
          },
        },
      );
    }
  }

  return null;
}

/**
 * Hardens cookie attributes set by @supabase/ssr on server responses.
 * Enforces SameSite=Lax and Secure in production while preserving Supabase options.
 */
export function buildSecureCookieOptions<T extends Record<string, unknown> | undefined>(
  options: T,
): Record<string, unknown> {
  const isProd = process.env.NODE_ENV === "production";
  return {
    ...(options ?? {}),
    sameSite: (options?.sameSite as string | boolean | undefined) ?? "lax",
    secure: isProd ? true : Boolean(options?.secure),
    path: (options?.path as string | undefined) ?? "/",
  };
}
