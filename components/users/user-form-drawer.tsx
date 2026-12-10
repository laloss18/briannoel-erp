"use client";

import { useId, useState, type FormEvent } from "react";
import { AlertTriangle, Eye, EyeOff, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { FormActionBar } from "@/components/ui/form-action-bar";
import { Input, Select } from "@/components/ui/input";
import { SheetDrawer } from "@/components/ui/sheet-drawer";
import { StatusBanner } from "@/components/ui/status-banner";
import { validateVenezuelanMobilePhone } from "@/lib/domain/customer-validation";
import { ROLE_LABELS } from "@/lib/utils/labels";
import { ROLES, type Profile, type Role } from "@/types";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PASSWORD_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%";

function generateTemporaryPassword(length = 12): string {
  if (typeof window !== "undefined" && window.crypto?.getRandomValues) {
    const bytes = new Uint32Array(length);
    window.crypto.getRandomValues(bytes);
    return Array.from(bytes, (value) => PASSWORD_ALPHABET[value % PASSWORD_ALPHABET.length]).join("");
  }
  return "Briannoel!2026";
}

interface FormErrors {
  nombre?: string;
  email?: string;
  telefono?: string;
  role?: string;
  password?: string;
}

export interface UserFormDrawerProps {
  open: boolean;
  onClose: () => void;
  editingUser: Profile | null;
  currentUserRole: Role;
  onCreated: (result: { profile: Profile; temporaryPassword: string }) => void;
  onUpdated: (profile: Profile) => void;
}

interface UserFormBodyProps {
  editingUser: Profile | null;
  currentUserRole: Role;
  onClose: () => void;
  onCreated: (result: { profile: Profile; temporaryPassword: string }) => void;
  onUpdated: (profile: Profile) => void;
}

function UserFormBody({
  editingUser,
  currentUserRole,
  onClose,
  onCreated,
  onUpdated,
}: UserFormBodyProps) {
  const isEditing = editingUser !== null;
  const formId = useId();

  const [nombre, setNombre] = useState(editingUser?.name ?? "");
  const [email, setEmail] = useState(editingUser?.email ?? "");
  const [telefono, setTelefono] = useState(editingUser?.phone ?? "");
  const [role, setRole] = useState<Role>(editingUser?.role ?? "promotor");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const selectableRoles = ROLES.filter(
    (candidate) => candidate !== "owner" || currentUserRole === "owner",
  );

  function validate(): boolean {
    const nextErrors: FormErrors = {};
    const trimmedName = nombre.trim();
    const trimmedPhone = telefono.trim();
    const trimmedEmail = email.trim().toLowerCase();

    if (trimmedName.length < 2 || trimmedName.length > 150) {
      nextErrors.nombre = "Ingresa un nombre entre 2 y 150 caracteres.";
    }

    if (trimmedPhone.length > 0) {
      const phoneCheck = validateVenezuelanMobilePhone(trimmedPhone);
      if (!phoneCheck.valid) {
        nextErrors.telefono = phoneCheck.error;
      }
    }

    if (!isEditing) {
      if (!trimmedEmail || !EMAIL_REGEX.test(trimmedEmail) || trimmedEmail.length > 255) {
        nextErrors.email = "Ingresa un correo electrónico válido.";
      }
      if (password.length < 8 || password.length > 128) {
        nextErrors.password = "La contraseña temporal debe tener entre 8 y 128 caracteres.";
      }
    }

    if (role === "owner" && currentUserRole !== "owner") {
      nextErrors.role = "Solo el dueño puede asignar el rol de Dueño.";
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  }

  function handleGeneratePassword() {
    const generated = generateTemporaryPassword(12);
    setPassword(generated);
    setShowPassword(true);
    setErrors((prev) => ({ ...prev, password: undefined }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitError(null);

    if (!validate()) return;

    setSubmitting(true);
    try {
      const normalizedPhone = telefono.trim()
        ? validateVenezuelanMobilePhone(telefono.trim()).normalized
        : "";

      if (isEditing && editingUser) {
        const response = await fetch(`/api/admin/users/${editingUser.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: nombre.trim(),
            phone: normalizedPhone,
            role,
          }),
        });

        const data = (await response.json().catch(() => ({}))) as {
          profile?: Profile;
          error?: string;
        };

        if (!response.ok || !data.profile) {
          setSubmitError(data.error ?? "No se pudo actualizar el usuario.");
          return;
        }

        onUpdated(data.profile);
        onClose();
        return;
      }

      const response = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: nombre.trim(),
          email: email.trim().toLowerCase(),
          phone: normalizedPhone,
          role,
          password,
        }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        profile?: Profile;
        temporaryPassword?: string;
        error?: string;
      };

      if (!response.ok || !data.profile) {
        setSubmitError(data.error ?? "No se pudo crear el usuario.");
        return;
      }

      onCreated({
        profile: data.profile,
        temporaryPassword: data.temporaryPassword ?? password,
      });
      onClose();
    } catch {
      setSubmitError("Error de conexión al guardar los cambios. Intenta nuevamente.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={(e) => void handleSubmit(e)} noValidate className="flex flex-col gap-4 pb-2">
      {submitError ? (
        <StatusBanner tone="danger" icon={AlertTriangle}>
          {submitError}
        </StatusBanner>
      ) : null}

      {isEditing && editingUser ? (
        <div className="rounded-2xl border border-border/70 bg-surface-muted/50 px-3.5 py-2.5">
          <p className="text-xs font-medium text-muted">Correo de la cuenta</p>
          <p className="mt-0.5 font-mono text-xs font-semibold text-foreground break-all">
            {editingUser.email}
          </p>
        </div>
      ) : null}

      <Field
        label="Nombre completo"
        htmlFor={`${formId}-nombre`}
        required
        error={errors.nombre}
      >
        <Input
          id={`${formId}-nombre`}
          type="text"
          value={nombre}
          onChange={(e) => {
            setNombre(e.target.value);
            if (errors.nombre) setErrors((prev) => ({ ...prev, nombre: undefined }));
          }}
          placeholder="Ej. María Fernanda Rojas"
          autoComplete="name"
          error={errors.nombre}
        />
      </Field>

      {!isEditing ? (
        <Field
          label="Correo electrónico"
          htmlFor={`${formId}-email`}
          required
          error={errors.email}
        >
          <Input
            id={`${formId}-email`}
            type="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }));
            }}
            placeholder="usuario@briannoel.com"
            autoComplete="email"
            error={errors.email}
          />
        </Field>
      ) : null}

      <Field
        label="Teléfono"
        htmlFor={`${formId}-telefono`}
        hint="Opcional"
        error={errors.telefono}
      >
        <Input
          id={`${formId}-telefono`}
          type="tel"
          value={telefono}
          onChange={(e) => {
            setTelefono(e.target.value);
            if (errors.telefono) setErrors((prev) => ({ ...prev, telefono: undefined }));
          }}
          placeholder="+58 412 0000000"
          autoComplete="tel"
          error={errors.telefono}
        />
      </Field>

      <Field
        label="Rol en el equipo"
        htmlFor={`${formId}-role`}
        required
        hint={
          currentUserRole !== "owner"
            ? "Solo el dueño puede crear o asignar el rol Dueño."
            : undefined
        }
        error={errors.role}
      >
        <Select
          id={`${formId}-role`}
          value={role}
          onChange={(e) => {
            setRole(e.target.value as Role);
            if (errors.role) setErrors((prev) => ({ ...prev, role: undefined }));
          }}
          error={errors.role}
        >
          {selectableRoles.map((itemRole) => (
            <option key={itemRole} value={itemRole}>
              {ROLE_LABELS[itemRole]}
            </option>
          ))}
        </Select>
      </Field>

      {!isEditing ? (
        <Field
          label="Contraseña temporal"
          htmlFor={`${formId}-password`}
          required
          hint="Mínimo 8 caracteres. El usuario deberá guardarla al iniciar sesión."
          error={errors.password}
        >
          <div className="flex items-center gap-2">
            <div className="relative flex-1 min-w-0">
              <Input
                id={`${formId}-password`}
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (errors.password) setErrors((prev) => ({ ...prev, password: undefined }));
                }}
                placeholder="Mínimo 8 caracteres"
                autoComplete="new-password"
                className="pr-12 font-mono"
                error={errors.password}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                className="absolute right-1 top-1/2 -translate-y-1/2 flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-muted hover:text-foreground cursor-pointer"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden />
                )}
              </button>
            </div>

            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleGeneratePassword}
              className="min-h-[48px] shrink-0 px-3"
              aria-label="Generar contraseña segura"
            >
              <RefreshCw className="h-4 w-4 shrink-0" aria-hidden />
              <span>Generar</span>
            </Button>
          </div>
        </Field>
      ) : null}

      <FormActionBar
        cancelLabel="Cancelar"
        submitLabel="Guardar"
        loading={submitting}
        onCancel={onClose}
        className="pt-2"
      />
    </form>
  );
}

/**
 * Drawer form for creating a new user account or updating an existing user's profile and role.
 */
export function UserFormDrawer({
  open,
  onClose,
  editingUser,
  currentUserRole,
  onCreated,
  onUpdated,
}: UserFormDrawerProps) {
  return (
    <SheetDrawer
      open={open}
      onClose={onClose}
      title={editingUser ? "Editar usuario" : "Nuevo usuario"}
    >
      {open ? (
        <UserFormBody
          key={editingUser ? editingUser.id : "new-user"}
          editingUser={editingUser}
          currentUserRole={currentUserRole}
          onClose={onClose}
          onCreated={onCreated}
          onUpdated={onUpdated}
        />
      ) : null}
    </SheetDrawer>
  );
}
