import { NextResponse, type NextRequest } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getRequestId, logError, logWarn } from "@/lib/observability/logger";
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
  | { admin: SupabaseClient; caller: CallerProfile; requestId: string; errorResponse?: never }
  | { errorResponse: NextResponse; admin?: never; caller?: never; requestId?: never };

function noStoreJson(body: Record<string, unknown>, status: number, requestId: string): NextResponse {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "x-request-id": requestId,
    },
  });
}

/**
 * Verifies that the incoming request belongs to an authenticated, active,
 * and approved owner/admin user (plus AAL2 MFA when enforced), returning a
 * service-role admin client.
 */
export async function requireAdminCaller(request?: NextRequest): Promise<AuthCheckResult> {
  const requestId = getRequestId(request);

  if (!isSupabaseMode()) {
    return {
      errorResponse: noStoreJson(
        { error: "Autenticación de Supabase no configurada.", requestId },
        503,
        requestId,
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
        errorResponse: noStoreJson({ error: "No autorizado.", requestId }, 401, requestId),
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
        errorResponse: noStoreJson(
          { error: "Perfil de operador no encontrado.", requestId },
          403,
          requestId,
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
      logWarn("admin.auth.forbidden", {
        requestId,
        userId: user.id,
        role: callerRole,
        activo: isActive,
        estado_registro: regStatus,
      });
      return {
        errorResponse: noStoreJson(
          { error: "Acceso denegado. Se requiere rol administrador activo.", requestId },
          403,
          requestId,
        ),
      };
    }

    // Enforce MFA (AAL2) for owner/admin when enabled
    if (process.env.NEXT_PUBLIC_REQUIRE_ADMIN_MFA === "true") {
      const mfaApi = supabase.auth.mfa;
      if (mfaApi && typeof mfaApi.getAuthenticatorAssuranceLevel === "function") {
        const { data: aalData, error: aalError } =
          await mfaApi.getAuthenticatorAssuranceLevel();
        if (aalError || aalData?.currentLevel !== "aal2") {
          logWarn("admin.auth.mfa_required", {
            requestId,
            userId: user.id,
            currentLevel: aalData?.currentLevel ?? null,
          });
          return {
            errorResponse: noStoreJson(
              {
                error:
                  "Se requiere verificación en dos pasos (MFA) activa para operaciones administrativas.",
                code: "mfa_required",
                requestId,
              },
              403,
              requestId,
            ),
          };
        }
      }
    }

    return {
      admin,
      requestId,
      caller: {
        id: String(profile.id),
        role: callerRole,
        activo: isActive,
        estado_registro: regStatus,
      },
    };
  } catch (err) {
    logError("admin.auth.internal_error", { requestId, error: err });
    return {
      errorResponse: noStoreJson(
        { error: "Error interno de autenticación.", requestId },
        500,
        requestId,
      ),
    };
  }
}
