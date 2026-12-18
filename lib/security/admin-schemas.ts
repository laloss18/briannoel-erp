import { z } from "zod";
import { validateVenezuelanMobilePhone } from "@/lib/domain/customer-validation";
import { ROLES, type Role } from "@/types";

const roleSchema = z.enum(ROLES as unknown as [Role, ...Role[]], {
  message: "Rol de usuario inválido.",
});

export const uuidParamSchema = z.string().uuid("ID de usuario inválido.");

export const createUserBodySchema = z
  .object({
    name: z.string().trim().min(2).max(150).optional(),
    nombre: z.string().trim().min(2).max(150).optional(),
    phone: z.string().nullable().optional(),
    telefono: z.string().nullable().optional(),
    email: z
      .string({ message: "El correo electrónico es obligatorio." })
      .trim()
      .toLowerCase()
      .max(255, "Correo electrónico inválido.")
      .email("Correo electrónico inválido."),
    password: z
      .string({ message: "La contraseña temporal debe tener entre 8 y 128 caracteres." })
      .min(8, "La contraseña temporal debe tener entre 8 y 128 caracteres.")
      .max(128, "La contraseña temporal debe tener entre 8 y 128 caracteres."),
    role: roleSchema,
  })
  .strict();

export const patchUserBodySchema = z
  .object({
    name: z.string().trim().min(2).max(150).optional(),
    nombre: z.string().trim().min(2).max(150).optional(),
    phone: z.string().nullable().optional(),
    telefono: z.string().nullable().optional(),
    role: roleSchema.optional(),
    activo: z.boolean({ message: "El campo activo debe ser booleano." }).optional(),
    estado_registro: z
      .enum(["aprobado", "rechazado"], {
        message: "Estado de registro inválido. Usa 'aprobado' o 'rechazado'.",
      })
      .optional(),
    motivo_rechazo: z.string().optional(),
    reason: z.string().optional(),
  })
  .strict();

export const resetPasswordBodySchema = z
  .object({
    action: z.literal("reset_password", { message: "Acción no soportada." }).optional(),
    password: z
      .string()
      .min(8, "La contraseña temporal debe tener entre 8 y 128 caracteres.")
      .max(128, "La contraseña temporal debe tener entre 8 y 128 caracteres.")
      .optional(),
  })
  .strict();

export function normalizeOptionalPhone(
  rawPhone: string | null | undefined,
): { ok: true; phone: string } | { ok: false; error: string } {
  const trimmed = typeof rawPhone === "string" ? rawPhone.trim() : "";
  if (trimmed.length === 0) {
    return { ok: true, phone: "" };
  }
  const check = validateVenezuelanMobilePhone(trimmed);
  if (!check.valid) {
    return { ok: false, error: check.error ?? "Teléfono móvil venezolano inválido." };
  }
  return { ok: true, phone: check.normalized };
}
