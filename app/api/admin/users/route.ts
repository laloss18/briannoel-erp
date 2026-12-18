import { NextResponse, type NextRequest } from "next/server";
import { getRequestId, logError, logInfo } from "@/lib/observability/logger";
import { createUserBodySchema, normalizeOptionalPhone } from "@/lib/security/admin-schemas";
import { assertSameOriginMutation } from "@/lib/security/csrf";
import {
  checkRateLimit,
  getClientIp,
  rateLimitExceededResponse,
} from "@/lib/security/rate-limit";
import { requireAdminCaller } from "@/lib/supabase/require-admin";

const PROFILE_SELECT_COLUMNS =
  "id, email, name, phone, role, activo, estado_registro, motivo_rechazo, revisado_por, revisado_en, compensation, created_at, updated_at";

function adminJson(body: Record<string, unknown>, status: number, requestId: string): NextResponse {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "x-request-id": requestId,
    },
  });
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  const requestId = getRequestId(request);
  const ip = getClientIp(request);
  const rate = await checkRateLimit(`admin_users_list:${ip}`, {
    limit: 60,
    windowSeconds: 60,
  });
  if (!rate.allowed) {
    return rateLimitExceededResponse(rate.retryAfterSeconds, requestId);
  }

  const auth = await requireAdminCaller(request);
  if (auth.errorResponse) return auth.errorResponse;

  const { data, error } = await auth.admin
    .from("profiles")
    .select(PROFILE_SELECT_COLUMNS)
    .order("created_at", { ascending: false });

  if (error) {
    logError("admin.users.list_failed", { requestId, error });
    return adminJson(
      { error: "No se pudo consultar el directorio de usuarios.", requestId },
      500,
      requestId,
    );
  }

  return adminJson({ users: data ?? [] }, 200, requestId);
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  const csrfError = assertSameOriginMutation(request);
  if (csrfError) return csrfError;

  const requestId = getRequestId(request);
  const ip = getClientIp(request);
  const rate = await checkRateLimit(`admin_users_create:${ip}`, {
    limit: 20,
    windowSeconds: 60,
  });
  if (!rate.allowed) {
    return rateLimitExceededResponse(rate.retryAfterSeconds, requestId);
  }

  const auth = await requireAdminCaller(request);
  if (auth.errorResponse) return auth.errorResponse;

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return adminJson({ error: "Cuerpo JSON inválido.", requestId }, 400, requestId);
  }

  if (!rawBody || typeof rawBody !== "object" || Array.isArray(rawBody)) {
    return adminJson({ error: "Formato de solicitud inválido.", requestId }, 400, requestId);
  }

  const parsed = createUserBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message ?? "Datos de solicitud inválidos.";
    return adminJson({ error: firstIssue, requestId }, 400, requestId);
  }

  const name = (parsed.data.name ?? parsed.data.nombre ?? "").trim();
  if (name.length < 2 || name.length > 150) {
    return adminJson(
      { error: "El nombre es obligatorio (entre 2 y 150 caracteres).", requestId },
      400,
      requestId,
    );
  }

  const phoneResult = normalizeOptionalPhone(parsed.data.phone ?? parsed.data.telefono);
  if (!phoneResult.ok) {
    return adminJson({ error: phoneResult.error, requestId }, 400, requestId);
  }

  const { email, password, role } = parsed.data;
  if (role === "owner" && auth.caller.role !== "owner") {
    return adminJson(
      { error: "Solo el owner puede crear usuarios con rol owner.", requestId },
      403,
      requestId,
    );
  }

  const { data: authData, error: createAuthError } = await auth.admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: {
      name,
      phone: phoneResult.phone,
      role,
    },
  });

  if (createAuthError || !authData.user) {
    const rawMsg = createAuthError?.message ?? "";
    const isDuplicate =
      rawMsg.toLowerCase().includes("already") || createAuthError?.status === 422;
    logError("admin.users.create_auth_failed", {
      requestId,
      email,
      isDuplicate,
      error: createAuthError,
    });
    return adminJson(
      {
        error: isDuplicate
          ? "Ya existe un usuario registrado con ese correo."
          : "No se pudo crear el usuario.",
        requestId,
      },
      isDuplicate ? 409 : 400,
      requestId,
    );
  }

  const { data: profile, error: upsertError } = await auth.admin
    .from("profiles")
    .upsert(
      {
        id: authData.user.id,
        email,
        name,
        phone: phoneResult.phone,
        role,
        activo: true,
        estado_registro: "aprobado",
        motivo_rechazo: null,
      },
      { onConflict: "id" },
    )
    .select(PROFILE_SELECT_COLUMNS)
    .single();

  if (upsertError || !profile) {
    // Compensating rollback so auth.users and public.profiles never drift
    await auth.admin.auth.admin.deleteUser(authData.user.id);
    logError("admin.users.create_profile_failed", {
      requestId,
      userId: authData.user.id,
      error: upsertError,
    });
    return adminJson(
      { error: "No se pudo guardar el perfil del usuario.", requestId },
      500,
      requestId,
    );
  }

  logInfo("admin.users.created", {
    requestId,
    actorId: auth.caller.id,
    targetUserId: authData.user.id,
    role,
  });

  return adminJson(
    {
      profile,
      temporaryPassword: password,
    },
    201,
    requestId,
  );
}
