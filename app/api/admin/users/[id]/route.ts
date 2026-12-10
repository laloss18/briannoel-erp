import { randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { validateVenezuelanMobilePhone } from "@/lib/domain/customer-validation";
import { requireAdminCaller } from "@/lib/supabase/require-admin";
import { ROLES, type RegistrationStatus, type Role } from "@/types";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const BAN_DURATION_FOREVER = "876000h";

function isValidRole(value: unknown): value is Role {
  return typeof value === "string" && (ROLES as readonly string[]).includes(value);
}

function generateTemporaryPassword(): string {
  return randomBytes(9).toString("base64url").slice(0, 12);
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const auth = await requireAdminCaller();
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  if (!UUID_REGEX.test(id)) {
    return NextResponse.json({ error: "ID de usuario inválido." }, { status: 400 });
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Cuerpo JSON inválido." }, { status: 400 });
  }

  if (!rawBody || typeof rawBody !== "object" || Array.isArray(rawBody)) {
    return NextResponse.json({ error: "Formato de solicitud inválido." }, { status: 400 });
  }

  const body = rawBody as Record<string, unknown>;
  const rawName = body.name !== undefined ? body.name : body.nombre;
  const rawPhone = body.phone !== undefined ? body.phone : body.telefono;
  const rawRole = body.role;
  const rawActivo = body.activo;
  const rawEstadoRegistro = body.estado_registro;
  const rawMotivoRechazo =
    body.motivo_rechazo !== undefined ? body.motivo_rechazo : body.reason;

  const updates: Record<string, unknown> = {};

  if (rawName !== undefined) {
    if (typeof rawName !== "string" || rawName.trim().length < 2 || rawName.trim().length > 150) {
      return NextResponse.json(
        { error: "El nombre debe tener entre 2 y 150 caracteres." },
        { status: 400 },
      );
    }
    updates.name = rawName.trim();
  }

  if (rawPhone !== undefined) {
    if (rawPhone !== null && typeof rawPhone !== "string") {
      return NextResponse.json({ error: "El teléfono debe ser texto." }, { status: 400 });
    }
    const rawPhoneTrimmed = typeof rawPhone === "string" ? rawPhone.trim() : "";
    if (rawPhoneTrimmed.length > 0) {
      const phoneCheck = validateVenezuelanMobilePhone(rawPhoneTrimmed);
      if (!phoneCheck.valid) {
        return NextResponse.json(
          { error: phoneCheck.error ?? "Teléfono móvil venezolano inválido." },
          { status: 400 },
        );
      }
      updates.phone = phoneCheck.normalized;
    } else {
      updates.phone = "";
    }
  }

  if (rawRole !== undefined) {
    if (!isValidRole(rawRole)) {
      return NextResponse.json({ error: "Rol de usuario inválido." }, { status: 400 });
    }
    if (rawRole === "owner" && auth.caller.role !== "owner") {
      return NextResponse.json(
        { error: "Solo el owner puede asignar el rol owner." },
        { status: 403 },
      );
    }
    updates.role = rawRole;
  }

  if (rawActivo !== undefined) {
    if (typeof rawActivo !== "boolean") {
      return NextResponse.json(
        { error: "El campo activo debe ser booleano." },
        { status: 400 },
      );
    }
    if (id === auth.caller.id && rawActivo === false) {
      return NextResponse.json(
        { error: "No puedes desactivar tu propio usuario." },
        { status: 400 },
      );
    }
    updates.activo = rawActivo;
  }

  let requestedStatus: RegistrationStatus | undefined;
  if (rawEstadoRegistro !== undefined) {
    if (rawEstadoRegistro !== "aprobado" && rawEstadoRegistro !== "rechazado") {
      return NextResponse.json(
        { error: "Estado de registro inválido. Usa 'aprobado' o 'rechazado'." },
        { status: 400 },
      );
    }
    requestedStatus = rawEstadoRegistro;
  }

  if (Object.keys(updates).length === 0 && requestedStatus === undefined) {
    return NextResponse.json(
      { error: "Debes indicar al menos un campo para actualizar." },
      { status: 400 },
    );
  }

  const { data: targetProfile, error: targetError } = await auth.admin
    .from("profiles")
    .select("id, role, activo, estado_registro")
    .eq("id", id)
    .single();

  if (targetError || !targetProfile) {
    return NextResponse.json({ error: "Usuario no encontrado." }, { status: 404 });
  }

  if (targetProfile.role === "owner" && auth.caller.role !== "owner") {
    return NextResponse.json(
      { error: "Un administrador no puede modificar a un usuario owner." },
      { status: 403 },
    );
  }

  const currentStatus =
    (targetProfile.estado_registro as RegistrationStatus | undefined) ?? "aprobado";
  const nowIso = new Date().toISOString();

  let authUpdatePayload: { ban_duration?: string; email_confirm?: boolean } | null = null;

  if (requestedStatus === "aprobado") {
    if (currentStatus !== "pendiente" && currentStatus !== "rechazado") {
      return NextResponse.json(
        { error: "Este usuario ya se encuentra aprobado." },
        { status: 409 },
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
      return NextResponse.json(
        { error: "No puedes rechazar tu propio usuario." },
        { status: 400 },
      );
    }
    if (currentStatus !== "pendiente") {
      return NextResponse.json(
        {
          error:
            currentStatus === "aprobado"
              ? "Un usuario aprobado no puede marcarse como rechazado. Usa desactivar acceso."
              : "La solicitud ya fue rechazada.",
        },
        { status: 409 },
      );
    }
    const reason = typeof rawMotivoRechazo === "string" ? rawMotivoRechazo.trim() : "";
    if (reason.length < 3 || reason.length > 300) {
      return NextResponse.json(
        { error: "Debes indicar un motivo de rechazo (entre 3 y 300 caracteres)." },
        { status: 400 },
      );
    }
    updates.estado_registro = "rechazado";
    updates.activo = false;
    updates.motivo_rechazo = reason;
    updates.revisado_por = auth.caller.id;
    updates.revisado_en = nowIso;
    authUpdatePayload = { ban_duration: BAN_DURATION_FOREVER };
  } else if (typeof updates.activo === "boolean") {
    if (updates.activo === true && currentStatus !== "aprobado") {
      return NextResponse.json(
        { error: "Debes aprobar la solicitud antes de activar este usuario." },
        { status: 409 },
      );
    }
    authUpdatePayload = {
      ban_duration: updates.activo ? "none" : BAN_DURATION_FOREVER,
    };
  }

  updates.updated_at = nowIso;

  const { data: updatedProfile, error: updateError } = await auth.admin
    .from("profiles")
    .update(updates)
    .eq("id", id)
    .select("*")
    .single();

  if (updateError || !updatedProfile) {
    return NextResponse.json(
      { error: updateError?.message ?? "No se pudo actualizar el perfil." },
      { status: 500 },
    );
  }

  if (authUpdatePayload) {
    const { error: authUpdateError } = await auth.admin.auth.admin.updateUserById(
      id,
      authUpdatePayload,
    );
    if (authUpdateError) {
      return NextResponse.json(
        { error: authUpdateError.message || "No se pudo actualizar el estado en Auth." },
        { status: 500 },
      );
    }
  }

  return NextResponse.json({ profile: updatedProfile }, { status: 200 });
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const auth = await requireAdminCaller();
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  if (!UUID_REGEX.test(id)) {
    return NextResponse.json({ error: "ID de usuario inválido." }, { status: 400 });
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Cuerpo JSON inválido." }, { status: 400 });
  }

  if (!rawBody || typeof rawBody !== "object" || Array.isArray(rawBody)) {
    return NextResponse.json({ error: "Formato de solicitud inválido." }, { status: 400 });
  }

  const body = rawBody as Record<string, unknown>;
  const action = body.action;
  if (action !== undefined && action !== "reset_password") {
    return NextResponse.json({ error: "Acción no soportada." }, { status: 400 });
  }

  let password: string;
  if (body.password !== undefined) {
    if (typeof body.password !== "string" || body.password.length < 8 || body.password.length > 128) {
      return NextResponse.json(
        { error: "La contraseña temporal debe tener entre 8 y 128 caracteres." },
        { status: 400 },
      );
    }
    password = body.password;
  } else if (action === "reset_password") {
    password = generateTemporaryPassword();
  } else {
    return NextResponse.json(
      { error: "Debes proporcionar una contraseña de al menos 8 caracteres." },
      { status: 400 },
    );
  }

  const { data: targetProfile, error: targetError } = await auth.admin
    .from("profiles")
    .select("id, role, estado_registro")
    .eq("id", id)
    .single();

  if (targetError || !targetProfile) {
    return NextResponse.json({ error: "Usuario no encontrado." }, { status: 404 });
  }

  if (targetProfile.role === "owner" && auth.caller.role !== "owner") {
    return NextResponse.json(
      { error: "Un administrador no puede restablecer la contraseña de un owner." },
      { status: 403 },
    );
  }

  const currentStatus =
    (targetProfile.estado_registro as RegistrationStatus | undefined) ?? "aprobado";
  if (currentStatus !== "aprobado") {
    return NextResponse.json(
      { error: "Solo se puede restablecer la contraseña de usuarios aprobados." },
      { status: 409 },
    );
  }

  const { error: resetError } = await auth.admin.auth.admin.updateUserById(id, {
    password,
  });

  if (resetError) {
    return NextResponse.json(
      { error: resetError.message || "No se pudo restablecer la contraseña." },
      { status: 500 },
    );
  }

  return NextResponse.json({ ok: true, temporaryPassword: password }, { status: 200 });
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const auth = await requireAdminCaller();
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  if (!UUID_REGEX.test(id)) {
    return NextResponse.json({ error: "ID de usuario inválido." }, { status: 400 });
  }

  if (id === auth.caller.id) {
    return NextResponse.json(
      { error: "No puedes eliminar tu propio usuario." },
      { status: 400 },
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
    return NextResponse.json(
      { error: deleteProfileError.message || "No se pudo eliminar la solicitud." },
      { status: 500 },
    );
  }

  if (!deletedRows || deletedRows.length === 0) {
    return NextResponse.json(
      { error: "Solo se pueden eliminar solicitudes en estado rechazado." },
      { status: 409 },
    );
  }

  const { error: deleteAuthError } = await auth.admin.auth.admin.deleteUser(id);
  if (deleteAuthError) {
    return NextResponse.json(
      { error: deleteAuthError.message || "No se pudo eliminar la cuenta en Auth." },
      { status: 500 },
    );
  }

  return NextResponse.json({ ok: true, id }, { status: 200 });
}
