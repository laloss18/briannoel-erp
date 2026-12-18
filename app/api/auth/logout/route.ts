import { NextResponse, type NextRequest } from "next/server";
import { assertSameOriginMutation } from "@/lib/security/csrf";
import { isSupabaseMode } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * Server-side logout endpoint that terminates the Supabase session and emits
 * Clear-Site-Data headers to ensure complete browser state cleanup.
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  const csrfError = assertSameOriginMutation(request, { requireJson: false });
  if (csrfError) return csrfError;

  if (isSupabaseMode()) {
    try {
      const supabase = await createSupabaseServerClient();
      await supabase.auth.signOut();
    } catch {
      // Proceed with header-based cleanup even if Supabase signOut fails
    }
  }

  return NextResponse.json(
    { ok: true },
    {
      status: 200,
      headers: {
        "Cache-Control": "no-store",
        "Clear-Site-Data": '"cookies", "storage", "cache"',
        Vary: "Sec-Fetch-Dest, Sec-Fetch-Mode, Sec-Fetch-Site",
      },
    },
  );
}
