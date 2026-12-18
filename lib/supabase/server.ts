import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { buildSecureCookieOptions } from "@/lib/security/csrf";
import { getSupabaseConfig } from "./config";

/**
 * Creates a per-request Supabase server client bound to Next.js cookies.
 */
export async function createSupabaseServerClient(): Promise<SupabaseClient> {
  const cookieStore = await cookies();
  const { url, publishableKey } = getSupabaseConfig();

  if (!url || !publishableKey) {
    throw new Error(
      "Supabase public credentials are missing (NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY).",
    );
  }

  return createServerClient(url, publishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(
              name,
              value,
              buildSecureCookieOptions(options as Record<string, unknown> | undefined),
            );
          }
        } catch {
          // Ignored when called from a Server Component where mutating cookies is disallowed;
          // proxy.ts handles refreshing auth cookies on incoming requests.
        }
      },
    },
  });
}
