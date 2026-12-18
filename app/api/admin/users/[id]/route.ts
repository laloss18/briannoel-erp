import { randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { getRequestId, logError, logInfo, logWarn } from "@/lib/observability/logger";
import {
  normalizeOptionalPhone,
  patchUserBodySchema,
  resetPasswordBodySchema,
  uuidParamSchema,
} from "@/lib/security/admin-schemas";
import { assertSameOriginMutation } from "@/lib/security/csrf";
import {
  checkRateLimit,
  getClientIp,
  rateLimitExceededResponse,
} from "@/lib/security/rate-limit";
import { requireAdminCaller } from "@/lib/supabase/require-admin";
import type { RegistrationStatus } from "@/types";

const BAN_DURATION_FOREVER = "876000h";

function generateTemporaryPassword(): string {
  return randomBytes(9).toString("base64url").slice(0, 12);
}

function adminJson(body: Record<string, unknown>, status: number, requestId: string): NextResponse {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "x-request-id": requestId,
    },
  });
}

async function revokeUserSessions(
  adminClient: {
    auth: {
      admin: {
        signOut?: (
          jwt: string,
          scope?: "global" | "local" | "others",
        ) => Promise<{ error: unknown }>;
      };
    };
  },
  userId: string,
  requestId: string,
  reason: string,
): Promise<void> {
  if (typeof adminClient.auth?.admin?.signOut !== "function") return;
  try {
    const { error } = await adminClient.auth.admin.signOut(userId, "global");
    if (error) {
      logWarn("admin.users.session_revoke_warning", { requestId, userId, reason, error });
    } else {
      logInfo("admin.users.sessions_revoked", { requestId, userId, reason });
    }
  } catch (err) {
    logWarn("admin.users.session_revoke_exception", { requestId, userId, reason, error: err });
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const csrfError = assertSameOriginMutation(request);
  if (csrfError) return csrfError;

  const requestId = getRequestId(request);
  const ip = getClientIp(request);
  const rate = await checkRateLimit(`admin_users_patch:${ip}`, {
    limit: 30,
    windowSeconds: 60,
  });
  if (!rate.allowed) {
    return rateLimitExceededResponse(rate.retryAfterSeconds, requestId);
  }

  const auth = await requireAdminCaller(request);
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  if (!uuidParamSchema.safeParse(id).success) {
    return adminJson({ error: "ID de usuario inválido.", requestId }, 400, requestId);
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return adminJson({ error: "Cuerpo JSON inválido.", requestId }, 400, requestId);
  }

  if (!rawBody || typeof rawBody !== "object" || Array.isArray(rawBody)) {
    return adminJson({ error: "Formato de solicitud inválido.", requestId }, 400, requestId);
  }

  const parsed = patchUserBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message ?? "Datos de actualización inválidos.";
    return adminJson({ error: firstIssue, requestId }, 400, requestId);
  }

  const data = parsed.data;
  const updates: Record<string, unknown> = {};

  if (data.name !== undefined || data.nombre !== undefined) {
    const trimmedName = (data.name ?? data.nombre ?? "").trim();
    if (trimmedName.length < 2 || trimmedName.length > 150) {
      return adminJson(
        { error: "El nombre debe tener entre 2 y 150 caracteres.", requestId },
        400,
        requestId,
      );
    }
    updates.name = trimmedName;
  }

  if (data.phone !== undefined || data.telefono !== undefined) {
    const phoneResult = normalizeOptionalPhone(data.phone ?? data.telefono);
    if (!phoneResult.ok) {
      return adminJson({ error: phoneResult.error, requestId }, 400, requestId);
    }
    updates.phone = phoneResult.phone;
  }

  if (data.role !== undefined) {
    if (data.role === "owner" && auth.caller.role !== "owner") {
      return adminJson(
        { error: "Solo el owner puede asignar el rol owner.", requestId },
        403,
        requestId,
      );
    }
    updates.role = data.role;
  }

  if (data.activo !== undefined) {
    if (id === auth.caller.id && data.activo === false) {
      return adminJson(
        { error: "No puedes desactivar tu propio usuario.", requestId },
        400,
        requestId,
      );
    }
    updates.activo = data.activo;
  }

  const requestedStatus: RegistrationStatus | undefined = data.estado_registro;
  const rawMotivoRechazo = data.motivo_rechazo ?? data.reason;

  if (Object.keys(updates).length === 0 && requestedStatus === undefined) {
    return adminJson(
      { error: "Debes indicar al menos un campo para actualizar.", requestId },
      400,
      requestId,
    );
  }

  const { data: targetProfile, error: targetError } = await auth.admin
    .from("profiles")
    .select("id, role, activo, estado_registro")
    .eq("id", id)
    .single();

  if (targetError || !targetProfile) {
    return adminJson({ error: "Usuario no encontrado.", requestId }, 404, requestId);
  }

  if (targetProfile.role === "owner" && auth.caller.role !== "owner") {
    return adminJson(
      { error: "Un administrador no puede modificar a un usuario owner.", requestId },
      403,
      requestId,
    );
  }

  const currentStatus =
    (targetProfile.estado_registro as RegistrationStatus | undefined) ?? "aprobado";
  const nowIso = new Date().toISOString();

  let authUpdatePayload: { ban_duration?: string; email_confirm?: boolean } | null = null;
  let shouldRevokeSessions = false;
  let revokeReason = "";

  if (requestedStatus === "aprobado") {
    if (currentStatus !== "pendiente" && currentStatus !== "rechazado") {
      return adminJson(
        { error: "Este usuario ya se encuentra aprobado.", requestId },
        409,
        requestId,
      );
    }
    updates.estado_registro = "aprobado";
    updates.activo = true;
    updates.motivo_rechazo = null;
    updates.revisado_por = auth.caller.id;
    updates.revisado_en = nowIso;
    authUpdatePayload = { ban_duration: "none", email_confirm: true };
  } else if (requestedStatus === "rechazado") {
    if (id === auth.caller.id) {
      return adminJson(
        { error: "No puedes rechazar tu propio usuario.", requestId },
        400,
        requestId,
      );
    }
    if (currentStatus !== "pendiente") {
      return adminJson(
        {
          error:
            currentStatus === "aprobado"
              ? "Un usuario aprobado no puede marcarse como rechazado. Usa desactivar acceso."
              : "La solicitud ya fue rechazada.",
          requestId,
        },
        409,
        requestId,
      );
    }
    const reason = typeof rawMotivoRechazo === "string" ? rawMotivoRechazo.trim() : "";
    if (reason.length < 3 || reason.length > 300) {
      return adminJson(
        { error: "Debes indicar un motivo de rechazo (entre 3 y 300 caracteres).", requestId },
        400,
        requestId,
      );
    }
    updates.estado_registro = "rechazado";
    updates.activo = false;
    updates.motivo_rechazo = reason;
    updates.revisado_por = auth.caller.id;
    updates.revisado_en = nowIso;
    authUpdatePayload = { ban_duration: BAN_DURATION_FOREVER };
    shouldRevokeSessions = true;
    revokeReason = "registration_rejected";
  } else if (typeof updates.activo === "boolean") {
    if (updates.activo === true && currentStatus !== "aprobado") {
      return adminJson(
        { error: "Debes aprobar la solicitud antes de activar este usuario.", requestId },
        409,
        requestId,
      );
    }
    authUpdatePayload = {
      ban_duration: updates.activo ? "none" : BAN_DURATION_FOREVER,
    };
    if (updates.activo === false) {
      shouldRevokeSessions = true;
      revokeReason = "user_deactivated";
    }
  }

  if (updates.role !== undefined && updates.role !== targetProfile.role) {
    shouldRevokeSessions = true;
    revokeReason = revokeReason ? `${revokeReason}+role_changed` : "role_changed";
  }

  updates.updated_at = nowIso;

  const { data: updatedProfile, error: updateError } = await auth.admin
    .from("profiles")
    .update(updates)
    .eq("id", id)
    .select("*")
    .single();

  if (updateError || !updatedProfile) {
    logError("admin.users.update_profile_failed", {
      requestId,
      targetUserId: id,
      error: updateError,
    });
    return adminJson({ error: "No se pudo actualizar el perfil.", requestId }, 500, requestId);
  }

  if (authUpdatePayload) {
    const { error: authUpdateError } = await auth.admin.auth.admin.updateUserById(
      id,
      authUpdatePayload,
    );
    if (authUpdateError) {
      logError("admin.users.update_auth_failed", {
        requestId,
        targetUserId: id,
        error: authUpdateError,
      });
      return adminJson(
        { error: "No se pudo actualizar el estado en Auth.", requestId },
        500,
        requestId,
      );
    }
  }

  if (shouldRevokeSessions) {
    await revokeUserSessions(auth.admin, id, requestId, revokeReason);
  }

  logInfo("admin.users.updated", {
    requestId,
    actorId: auth.caller.id,
    targetUserId: id,
    changedFields: Object.keys(updates),
  });

  return adminJson({ profile: updatedProfile }, 200, requestId);
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const csrfError = assertSameOriginMutation(request);
  if (csrfError) return csrfError;

  const requestId = getRequestId(request);
  const ip = getClientIp(request);
  const rate = await checkRateLimit(`admin_users_reset_pw:${ip}`, {
    limit: 15,
    windowSeconds: 60,
  });
  if (!rate.allowed) {
    return rateLimitExceededResponse(rate.retryAfterSeconds, requestId);
  }

  const auth = await requireAdminCaller(request);
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  if (!uuidParamSchema.safeParse(id).success) {
    return adminJson({ error: "ID de usuario inválido.", requestId }, 400, requestId);
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return adminJson({ error: "Cuerpo JSON inválido.", requestId }, 400, requestId);
  }

  if (!rawBody || typeof rawBody !== "object" || Array.isArray(rawBody)) {
    return adminJson({ error: "Formato de solicitud inválido.", requestId }, 400, requestId);
  }

  const parsed = resetPasswordBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message ?? "Solicitud inválida.";
    return adminJson({ error: firstIssue, requestId }, 400, requestId);
  }

  let password: string;
  if (parsed.data.password !== undefined) {
    password = parsed.data.password;
  } else if (parsed.data.action === "reset_password") {
    password = generateTemporaryPassword();
  } else {
    return adminJson(
      { error: "Debes proporcionar una contraseña de al menos 8 caracteres.", requestId },
      400,
      requestId,
    );
  }

  const { data: targetProfile, error: targetError } = await auth.admin
    .from("profiles")
    .select("id, role, estado_registro")
    .eq("id", id)
    .single();

  if (targetError || !targetProfile) {
    return adminJson({ error: "Usuario no encontrado.", requestId }, 404, requestId);
  }

  if (targetProfile.role === "owner" && auth.caller.role !== "owner") {
    return adminJson(
      { error: "Un administrador no puede restablecer la contraseña de un owner.", requestId },
      403,
      requestId,
    );
  }

  const currentStatus =
    (targetProfile.estado_registro as RegistrationStatus | undefined) ?? "aprobado";
  if (currentStatus !== "aprobado") {
    return adminJson(
      { error: "Solo se puede restablecer la contraseña de usuarios aprobados.", requestId },
      409,
      requestId,
    );
  }

  const { error: resetError } = await auth.admin.auth.admin.updateUserById(id, {
    password,
  });

  if (resetError) {
    logError("admin.users.reset_password_failed", {
      requestId,
      targetUserId: id,
      error: resetError,
    });
    return adminJson(
      { error: "No se pudo restablecer la contraseña.", requestId },
      500,
      requestId,
    );
  }

  await revokeUserSessions(auth.admin, id, requestId, "password_reset");

  logInfo("admin.users.password_reset", {
    requestId,
    actorId: auth.caller.id,
    targetUserId: id,
  });

  return adminJson({ ok: true, temporaryPassword: password }, 200, requestId);
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const csrfError = assertSameOriginMutation(request, { requireJson: false });
  if (csrfError) return csrfError;

  const requestId = getRequestId(request);
  const ip = getClientIp(request);
  const rate = await checkRateLimit(`admin_users_delete:${ip}`, {
    limit: 15,
    windowSeconds: 60,
  });
  if (!rate.allowed) {
    return rateLimitExceededResponse(rate.retryAfterSeconds, requestId);
  }

  const auth = await requireAdminCaller(request);
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  if (!uuidParamSchema.safeParse(id).success) {
    return adminJson({ error: "ID de usuario inválido.", requestId }, 400, requestId);
  }

  if (id === auth.caller.id) {
    return adminJson(
      { error: "No puedes eliminar tu propio usuario.", requestId },
      400,
      requestId,
    );
  }

  const { data: targetProfile } = await auth.admin
    .from("profiles")
    .select("id, role")
    .eq("id", id)
    .single();

  if (targetProfile?.role === "owner" && auth.caller.role !== "owner") {
    return adminJson(
      { error: "Un administrador no puede eliminar un usuario owner.", requestId },
      403,
      requestId,
    );
  }

  // Atomic guard: only rejected registration requests can be deleted
  const { data: deletedRows, error: deleteProfileError } = await auth.admin
    .from("profiles")
    .delete()
    .eq("id", id)
    .eq("estado_registro", "rechazado")
    .select("id");

  if (deleteProfileError) {
    logError("admin.users.delete_profile_failed", {
      requestId,
      targetUserId: id,
      error: deleteProfileError,
    });
    return adminJson(
      { error: "No se pudo eliminar la solicitud.", requestId },
      500,
      requestId,
    );
  }

  if (!deletedRows || deletedRows.length === 0) {
    return adminJson(
      { error: "Solo se pueden eliminar solicitudes en estado rechazado.", requestId },
      409,
      requestId,
    );
  }

  const { error: deleteAuthError } = await auth.admin.auth.admin.deleteUser(id);
  if (deleteAuthError) {
    logError("admin.users.delete_auth_failed", {
      requestId,
      targetUserId: id,
      error: deleteAuthError,
    });
    return adminJson(
      { error: "No se pudo eliminar la cuenta en Auth.", requestId },
      500,
      requestId,
    );
  }

  logInfo("admin.users.rejected_deleted", {
    requestId,
    actorId: auth.caller.id,
    targetUserId: id,
  });

  return adminJson({ ok: true, id }, 200, requestId);
}
