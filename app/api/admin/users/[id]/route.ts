import { randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { isSupabaseMode } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { ROLES, type Role } from "@/types";

interface CallerProfile {
  id: string;
  role: Role;
  activo: boolean;
}

type AuthCheckResult =
  | { admin: SupabaseClient; caller: CallerProfile; errorResponse?: never }
  | { errorResponse: NextResponse; admin?: never; caller?: never };

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const BAN_DURATION_FOREVER = "876000h";

function isValidRole(value: unknown): value is Role {
  return typeof value === "string" && (ROLES as readonly string[]).includes(value);
}

function generateTemporaryPassword(): string {
  return randomBytes(9).toString("base64url").slice(0, 12);
}

async function requireAdminCaller(): Promise<AuthCheckResult> {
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
      .select("id, role, activo")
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
    if (!isActive || (callerRole !== "owner" && callerRole !== "admin")) {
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
      },
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Error interno de autenticación.";
    return {
      errorResponse: NextResponse.json({ error: message }, { status: 500 }),
    };
  }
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
    const phone = typeof rawPhone === "string" ? rawPhone.trim() : "";
    if (phone.length > 40) {
      return NextResponse.json(
        { error: "El teléfono no puede exceder 40 caracteres." },
        { status: 400 },
      );
    }
    updates.phone = phone;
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

  if (Object.keys(updates).length === 0) {
    return NextResponse.json(
      { error: "Debes indicar al menos un campo para actualizar." },
      { status: 400 },
    );
  }

  const { data: targetProfile, error: targetError } = await auth.admin
    .from("profiles")
    .select("id, role, activo")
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

  if (typeof updates.activo === "boolean") {
    const banDuration = updates.activo ? "none" : BAN_DURATION_FOREVER;
    const { error: authUpdateError } = await auth.admin.auth.admin.updateUserById(id, {
      ban_duration: banDuration,
    });
    if (authUpdateError) {
      return NextResponse.json(
        { error: authUpdateError.message || "No se pudo actualizar el estado en Auth." },
        { status: 500 },
      );
    }
  }

  updates.updated_at = new Date().toISOString();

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
    .select("id, role")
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
