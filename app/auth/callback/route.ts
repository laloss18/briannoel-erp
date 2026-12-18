import { createServerClient } from "@supabase/ssr";
import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { buildSecureCookieOptions } from "@/lib/security/csrf";
import { getRequestId } from "@/lib/observability/logger";
import {
  checkRateLimit,
  getClientIp,
  rateLimitExceededResponse,
} from "@/lib/security/rate-limit";
import { getSupabaseConfig } from "@/lib/supabase/config";

const ALLOWED_OTP_TYPES = new Set<EmailOtpType>([
  "signup",
  "invite",
  "magiclink",
  "recovery",
  "email_change",
  "email",
]);

function parseOtpType(raw: string | null): EmailOtpType | null {
  if (!raw) return null;
  return ALLOWED_OTP_TYPES.has(raw as EmailOtpType) ? (raw as EmailOtpType) : null;
}

function sanitizeNextPath(rawNext: string | null, fallback = "/"): string {
  if (!rawNext || !rawNext.startsWith("/") || rawNext.startsWith("//")) {
    return fallback;
  }
  return rawNext;
}

export async function GET(request: NextRequest) {
  const requestId = getRequestId(request);
  const ip = getClientIp(request);
  const rate = await checkRateLimit(`auth_callback:${ip}`, {
    limit: 30,
    windowSeconds: 60,
  });
  if (!rate.allowed) {
    return rateLimitExceededResponse(rate.retryAfterSeconds, requestId);
  }

  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = parseOtpType(searchParams.get("type"));
  const fallbackNext = type === "recovery" ? "/recuperar?mode=reset" : "/";
  const nextPath = sanitizeNextPath(searchParams.get("next"), fallbackNext);

  if (!code && !(tokenHash && type)) {
    return NextResponse.redirect(new URL("/login?error=auth_callback", origin));
  }

  const pendingCookies: Array<{
    name: string;
    value: string;
    options?: Record<string, unknown>;
  }> = [];

  const { url, publishableKey } = getSupabaseConfig();
  const supabase = createServerClient(url, publishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const cookie of cookiesToSet) {
          pendingCookies.push(cookie);
        }
      },
    },
  });

  function redirectWithCookies(path: string): NextResponse {
    const response = NextResponse.redirect(new URL(path, origin));
    for (const { name, value, options } of pendingCookies) {
      response.cookies.set(name, value, buildSecureCookieOptions(options));
    }
    return response;
  }

  let authError: Error | null = null;
  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    authError = error;
  } else if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type,
    });
    authError = error;
  }

  if (authError) {
    return redirectWithCookies("/login?error=auth_callback");
  }

  // Password recovery links proceed directly to reset form for approved/active users
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    await supabase.auth.signOut();
    return redirectWithCookies("/login?error=auth_callback");
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("activo, estado_registro")
    .eq("id", user.id)
    .single();

  if (profileError || !profile) {
    await supabase.auth.signOut();
    return redirectWithCookies("/login?error=auth_callback");
  }

  const status = (profile.estado_registro as string | undefined) ?? "aprobado";
  const isActive = profile.activo !== false;

  if (status === "pendiente") {
    await supabase.auth.signOut();
    return redirectWithCookies("/registro?estado=pendiente");
  }

  if (status === "rechazado" || !isActive) {
    await supabase.auth.signOut();
    return redirectWithCookies("/login?error=account_disabled");
  }

  return redirectWithCookies(nextPath);
}
