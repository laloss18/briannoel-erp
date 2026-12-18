import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { buildSecureCookieOptions } from "@/lib/security/csrf";
import { getSupabaseConfig, isSupabaseMode } from "@/lib/supabase/config";

function isPublicAuthRoute(pathname: string): boolean {
  return (
    pathname === "/login" ||
    pathname.startsWith("/login/") ||
    pathname === "/registro" ||
    pathname.startsWith("/registro/") ||
    pathname === "/recuperar" ||
    pathname.startsWith("/recuperar/") ||
    pathname === "/auth" ||
    pathname.startsWith("/auth/") ||
    pathname === "/~offline"
  );
}

function isLocalHostname(hostname: string): boolean {
  return (
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname.startsWith("192.168.") ||
    hostname.startsWith("10.") ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(hostname)
  );
}

function isNetworkFailure(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const message = "message" in err && typeof err.message === "string" ? err.message.toLowerCase() : "";
  const status = "status" in err && typeof err.status === "number" ? err.status : undefined;
  if (status === 0 || status === 502 || status === 503 || status === 504) return true;
  return (
    message.includes("fetch failed") ||
    message.includes("network") ||
    message.includes("econnrefused") ||
    message.includes("enotfound") ||
    message.includes("etimedout") ||
    message.includes("timeout")
  );
}

function attachRequestHeaders(response: NextResponse, requestId: string): NextResponse {
  response.headers.set("x-request-id", requestId);
  response.headers.set("Vary", "Sec-Fetch-Dest, Sec-Fetch-Mode, Sec-Fetch-Site");
  return response;
}

export async function proxy(request: NextRequest) {
  const requestId = request.headers.get("x-request-id")?.trim() || crypto.randomUUID();
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-request-id", requestId);

  // Enforce HTTPS redirect in production behind reverse proxies (non-local hosts)
  if (
    process.env.NODE_ENV === "production" &&
    request.headers.get("x-forwarded-proto") === "http" &&
    !isLocalHostname(request.nextUrl.hostname)
  ) {
    const httpsUrl = request.nextUrl.clone();
    httpsUrl.protocol = "https:";
    return attachRequestHeaders(NextResponse.redirect(httpsUrl, 308), requestId);
  }

  if (!isSupabaseMode()) {
    return attachRequestHeaders(
      NextResponse.next({ request: { headers: requestHeaders } }),
      requestId,
    );
  }

  const { pathname } = request.nextUrl;
  const hasSupabaseAuthCookie = request.cookies
    .getAll()
    .some((cookie) => cookie.name.startsWith("sb-") && cookie.value.length > 0);

  if (!hasSupabaseAuthCookie) {
    if (isPublicAuthRoute(pathname)) {
      return attachRequestHeaders(
        NextResponse.next({ request: { headers: requestHeaders } }),
        requestId,
      );
    }
    const loginUrl = new URL("/login", request.url);
    return attachRequestHeaders(NextResponse.redirect(loginUrl), requestId);
  }

  let response = NextResponse.next({
    request: { headers: requestHeaders },
  });

  try {
    const { url, publishableKey } = getSupabaseConfig();
    const supabase = createServerClient(url, publishableKey, {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          for (const { name, value } of cookiesToSet) {
            request.cookies.set(name, value);
          }
          response = NextResponse.next({
            request: { headers: requestHeaders },
          });
          for (const { name, value, options } of cookiesToSet) {
            response.cookies.set(
              name,
              value,
              buildSecureCookieOptions(options as Record<string, unknown> | undefined),
            );
          }
        },
      },
    });

    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if ((error || !user) && !isNetworkFailure(error) && !isPublicAuthRoute(pathname)) {
      const loginUrl = new URL("/login", request.url);
      const redirectResponse = NextResponse.redirect(loginUrl);
      // Propagate any cookie clear/refresh headers emitted by Supabase
      for (const cookie of response.cookies.getAll()) {
        redirectResponse.cookies.set(cookie);
      }
      return attachRequestHeaders(redirectResponse, requestId);
    }
  } catch (err) {
    // Preserve offline cold-start ONLY when Supabase is unreachable over the network
    if (!isNetworkFailure(err) && !isPublicAuthRoute(pathname)) {
      const loginUrl = new URL("/login", request.url);
      return attachRequestHeaders(NextResponse.redirect(loginUrl), requestId);
    }
  }

  return attachRequestHeaders(response, requestId);
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|sw.js|manifest.webmanifest|manifest.json|sitemap.xml|robots.txt|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|webmanifest)$).*)",
  ],
};
