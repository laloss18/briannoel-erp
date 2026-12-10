import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { isSupabaseMode } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { RegistrationStatus, Role } from "@/types";

export interface CallerProfile {
  id: string;
  role: Role;
  activo: boolean;
  estado_registro: RegistrationStatus;
}

export type AuthCheckResult =
  | { admin: SupabaseClient; caller: CallerProfile; errorResponse?: never }
  | { errorResponse: NextResponse; admin?: never; caller?: never };

/**
 * Verifies that the incoming request belongs to an authenticated, active,
 * and approved owner/admin user, returning a service-role admin client.
 */
export async function requireAdminCaller(): Promise<AuthCheckResult> {
  if (!isSupabaseMode()) {
    return {
      errorResponse: NextResponse.json(
        { error: "Autenticación de Supabase no configurada." },
        { status: 503 },
      ),
    };
  }

  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return {
        errorResponse: NextResponse.json({ error: "No autorizado." }, { status: 401 }),
      };
    }

    const admin = createSupabaseAdminClient();
    const { data: profile, error: profileError } = await admin
      .from("profiles")
      .select("id, role, activo, estado_registro")
      .eq("id", user.id)
      .single();

    if (profileError || !profile) {
      return {
        errorResponse: NextResponse.json(
          { error: "Perfil de operador no encontrado." },
          { status: 403 },
        ),
      };
    }

    const callerRole = profile.role as Role;
    const isActive = profile.activo === true;
    const regStatus =
      (profile.estado_registro as RegistrationStatus | undefined) ?? "aprobado";

    if (
      !isActive ||
      regStatus !== "aprobado" ||
      (callerRole !== "owner" && callerRole !== "admin")
    ) {
      return {
        errorResponse: NextResponse.json(
          { error: "Acceso denegado. Se requiere rol administrador activo." },
          { status: 403 },
        ),
      };
    }

    return {
      admin,
      caller: {
        id: String(profile.id),
        role: callerRole,
        activo: isActive,
        estado_registro: regStatus,
      },
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Error interno de autenticación.";
    return {
      errorResponse: NextResponse.json({ error: message }, { status: 500 }),
    };
  }
}
