import { NextResponse, type NextRequest } from "next/server";
import { validateVenezuelanMobilePhone } from "@/lib/domain/customer-validation";
import { requireAdminCaller } from "@/lib/supabase/require-admin";
import { ROLES, type Role } from "@/types";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isValidRole(value: unknown): value is Role {
  return typeof value === "string" && (ROLES as readonly string[]).includes(value);
}

export async function GET(): Promise<NextResponse> {
  const auth = await requireAdminCaller();
  if (auth.errorResponse) return auth.errorResponse;

  const { data, error } = await auth.admin
    .from("profiles")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ users: data ?? [] }, { status: 200 });
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  const auth = await requireAdminCaller();
  if (auth.errorResponse) return auth.errorResponse;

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
  const rawName = body.name ?? body.nombre;
  const rawPhone = body.phone ?? body.telefono;
  const rawEmail = body.email;
  const rawPassword = body.password;
  const rawRole = body.role;

  if (typeof rawName !== "string" || rawName.trim().length < 2 || rawName.trim().length > 150) {
    return NextResponse.json(
      { error: "El nombre es obligatorio (entre 2 y 150 caracteres)." },
      { status: 400 },
    );
  }

  if (rawPhone !== undefined && rawPhone !== null && typeof rawPhone !== "string") {
    return NextResponse.json({ error: "El teléfono debe ser texto." }, { status: 400 });
  }
  const rawPhoneTrimmed = typeof rawPhone === "string" ? rawPhone.trim() : "";
  let phone = "";
  if (rawPhoneTrimmed.length > 0) {
    const phoneCheck = validateVenezuelanMobilePhone(rawPhoneTrimmed);
    if (!phoneCheck.valid) {
      return NextResponse.json(
        { error: phoneCheck.error ?? "Teléfono móvil venezolano inválido." },
        { status: 400 },
      );
    }
    phone = phoneCheck.normalized;
  }

  if (typeof rawEmail !== "string") {
    return NextResponse.json({ error: "El correo electrónico es obligatorio." }, { status: 400 });
  }
  const email = rawEmail.trim().toLowerCase();
  if (!EMAIL_REGEX.test(email) || email.length > 255) {
    return NextResponse.json({ error: "Correo electrónico inválido." }, { status: 400 });
  }

  if (typeof rawPassword !== "string" || rawPassword.length < 8 || rawPassword.length > 128) {
    return NextResponse.json(
      { error: "La contraseña temporal debe tener entre 8 y 128 caracteres." },
      { status: 400 },
    );
  }

  if (!isValidRole(rawRole)) {
    return NextResponse.json({ error: "Rol de usuario inválido." }, { status: 400 });
  }

  if (rawRole === "owner" && auth.caller.role !== "owner") {
    return NextResponse.json(
      { error: "Solo el owner puede crear usuarios con rol owner." },
      { status: 403 },
    );
  }

  const name = rawName.trim();
  const password = rawPassword;

  const { data: authData, error: createAuthError } = await auth.admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: {
      name,
      phone,
      role: rawRole,
    },
  });

  if (createAuthError || !authData.user) {
    const rawMsg = createAuthError?.message ?? "No se pudo crear el usuario.";
    const isDuplicate =
      rawMsg.toLowerCase().includes("already") || createAuthError?.status === 422;
    return NextResponse.json(
      { error: isDuplicate ? "Ya existe un usuario registrado con ese correo." : rawMsg },
      { status: isDuplicate ? 409 : 400 },
    );
  }

  const { data: profile, error: upsertError } = await auth.admin
    .from("profiles")
    .upsert(
      {
        id: authData.user.id,
        email,
        name,
        phone,
        role: rawRole,
        activo: true,
        estado_registro: "aprobado",
        motivo_rechazo: null,
      },
      { onConflict: "id" },
    )
    .select("*")
    .single();

  if (upsertError || !profile) {
    // Compensating rollback so auth.users and public.profiles never drift
    await auth.admin.auth.admin.deleteUser(authData.user.id);
    return NextResponse.json(
      { error: upsertError?.message ?? "No se pudo guardar el perfil del usuario." },
      { status: 500 },
    );
  }

  return NextResponse.json(
    {
      profile,
      temporaryPassword: password,
    },
    { status: 201 },
  );
}
