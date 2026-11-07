"use client";

import { useEffect, useState } from "react";
import { Check, Plus, ShieldCheck, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { PageHeader } from "@/components/ui/page-header";
import { LoadingScreen, Spinner } from "@/components/ui/spinner";
import { getDataProvider } from "@/lib/data";
import { ROLE_LABELS } from "@/lib/utils/labels";
import { useSession } from "@/lib/session/session-provider";
import type { Profile, Role } from "@/types";
import { ROLES } from "@/types";

interface NewUserFormState {
  nombre: string;
  telefono: string;
  email: string;
  password: string;
  role: Role;
}

const EMPTY_USER_FORM: NewUserFormState = {
  nombre: "",
  telefono: "",
  email: "",
  password: "",
  role: "promotor",
};

export default function AjustesPage() {
  const { user, updateUser } = useSession();

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMessage, setProfileMessage] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  const [profiles, setProfiles] = useState<Profile[] | null>(null);
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [userForm, setUserForm] = useState<NewUserFormState>(EMPTY_USER_FORM);
  const [creatingUser, setCreatingUser] = useState(false);
  const [userError, setUserError] = useState<string | null>(null);

  const [closeThreshold, setCloseThreshold] = useState("1.00");
  const [savingThreshold, setSavingThreshold] = useState(false);
  const [thresholdMessage, setThresholdMessage] = useState<string | null>(null);
  const [thresholdError, setThresholdError] = useState<string | null>(null);

  const canManageUsers = user?.role === "admin" || user?.role === "owner";

  useEffect(() => {
    if (!user) return;
    let active = true;
    getDataProvider()
      .getPerfil(user.id)
      .then((profile) => {
        if (!active || !profile) return;
        setName(profile.name);
        setPhone(profile.phone);
        setEmail(profile.email);
      });
    return () => {
      active = false;
    };
  }, [user]);

  useEffect(() => {
    if (!canManageUsers) return;
    let active = true;
    const provider = getDataProvider();
    Promise.all([provider.listProfiles(), provider.getConfig()]).then(([p, cfg]) => {
      if (!active) return;
      setProfiles(p);
      const thresholdRow = cfg.find((c) => c.clave === "umbral_cierre_manual_usd");
      if (thresholdRow && typeof thresholdRow.valor === "number") {
        setCloseThreshold(String(thresholdRow.valor));
      } else {
        setCloseThreshold("1.00");
      }
    });
    return () => {
      active = false;
    };
  }, [canManageUsers]);

  if (!user) return <LoadingScreen />;

  async function handleSaveProfile() {
    setProfileMessage(null);
    setProfileError(null);
    if (!name.trim()) {
      setProfileError("Escribe tu nombre.");
      return;
    }
    if (!email.trim()) {
      setProfileError("Escribe tu correo.");
      return;
    }
    setSavingProfile(true);
    try {
      const updated = await getDataProvider().updatePerfil(user!.id, {
        name: name.trim(),
        phone: phone.trim(),
        email: email.trim(),
      });
      updateUser(updated);
      setProfileMessage("Tus datos se guardaron correctamente.");
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleCreateUser() {
    setUserError(null);
    if (!userForm.nombre.trim()) return setUserError("Escribe el nombre.");
    if (!userForm.telefono.trim()) return setUserError("Escribe el teléfono.");
    if (!userForm.email.trim()) return setUserError("Escribe el correo.");
    if (userForm.password.length < 6) {
      return setUserError("La contraseña debe tener al menos 6 caracteres.");
    }
    setCreatingUser(true);
    try {
      await getDataProvider().createUsuario({
        nombre: userForm.nombre.trim(),
        telefono: userForm.telefono.trim(),
        email: userForm.email.trim(),
        password: userForm.password,
        role: userForm.role,
      });
      const p = await getDataProvider().listProfiles();
      setProfiles(p);
      setUserForm(EMPTY_USER_FORM);
      setUserModalOpen(false);
    } finally {
      setCreatingUser(false);
    }
  }

  async function handleSaveThreshold(e: React.FormEvent) {
    e.preventDefault();
    setThresholdMessage(null);
    setThresholdError(null);
    const n = Number(closeThreshold.replace(",", "."));
    if (!Number.isFinite(n) || n < 0) {
      setThresholdError("Ingresa un monto válido para el umbral.");
      return;
    }
    setSavingThreshold(true);
    try {
      const provider = getDataProvider();
      await provider.updateConfigClave("umbral_cierre_manual_usd", n);
      setThresholdMessage("Umbral de cierre manual actualizado exitosamente.");
    } catch {
      setThresholdError("No se pudo guardar el umbral. Intenta de nuevo.");
    } finally {
      setSavingThreshold(false);
    }
  }

  const sortedUsers = (profiles ?? []).slice().sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Ajustes" />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="flex flex-col gap-3 lg:col-span-5">
          <h2 className="text-lg font-semibold text-foreground">Mis datos</h2>
          <Card className="flex flex-col gap-4 p-4 sm:p-5">
            <Field label="Nombre" htmlFor="nombre" required>
              <Input id="nombre" value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
            <Field label="Teléfono" htmlFor="telefono">
              <Input
                id="telefono"
                type="tel"
                inputMode="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </Field>
            <Field label="Correo" htmlFor="email" required>
              <Input
                id="email"
                type="email"
                inputMode="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </Field>
            <Field label="Rol" htmlFor="rol" hint="El rol lo asigna la empresa y no se puede cambiar aquí.">
              <Input id="rol" value={ROLE_LABELS[user.role]} disabled readOnly />
            </Field>

            {profileError ? <p className="text-sm font-medium text-danger">{profileError}</p> : null}
            {profileMessage ? (
              <p className="flex items-center gap-1.5 text-sm font-medium text-success">
                <Check className="h-4 w-4" aria-hidden />
                {profileMessage}
              </p>
            ) : null}

            <Button size="lg" fullWidth onClick={handleSaveProfile} disabled={savingProfile}>
              {savingProfile ? <Spinner className="h-5 w-5" /> : null}
              Guardar mis datos
            </Button>
          </Card>
        </section>

        {canManageUsers ? (
          <section className="flex flex-col gap-5 lg:col-span-7">
            <Card className="flex flex-col gap-4 p-4 sm:p-5">
              <div>
                <h3 className="text-sm font-bold text-foreground">Cierre manual de pedidos y condonación</h3>
                <p className="text-xs text-muted">
                  Umbral máximo en USD para que dueños y administradores puedan cerrar una cuenta con saldo residual (ADR-38).
                </p>
              </div>

              <form onSubmit={handleSaveThreshold} className="flex flex-col gap-3.5">
                <Field
                  label="Umbral máximo de condonación ($ USD)"
                  htmlFor="umbral-cierre"
                  hint="Por defecto $1.00 USD. Si el saldo pendiente es menor o igual a este monto, se permite liquidar la cuenta."
                  required
                >
                  <Input
                    id="umbral-cierre"
                    type="number"
                    step="0.01"
                    min="0"
                    value={closeThreshold}
                    onChange={(e) => setCloseThreshold(e.target.value)}
                  />
                </Field>

                {thresholdError ? <p className="text-xs font-medium text-danger">{thresholdError}</p> : null}
                {thresholdMessage ? (
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-success">
                    <Check className="h-4 w-4" aria-hidden="true" />
                    {thresholdMessage}
                  </p>
                ) : null}

                <Button
                  type="submit"
                  variant="secondary"
                  size="md"
                  className="min-h-11 text-xs font-bold gap-2 self-start"
                  disabled={savingThreshold}
                >
                  {savingThreshold ? <Spinner className="h-4 w-4" /> : <Check className="h-4 w-4" />}
                  Guardar umbral
                </Button>
              </form>
            </Card>

            <div className="flex items-center justify-between gap-3 pt-3">
              <h2 className="text-lg font-semibold text-foreground">Usuarios ({sortedUsers.length})</h2>
              <Button size="sm" onClick={() => setUserModalOpen(true)}>
                <Plus className="h-4 w-4" aria-hidden />
                Agregar
              </Button>
            </div>

            {profiles === null ? (
              <Card className="flex h-20 items-center justify-center p-4">
                <Spinner />
              </Card>
            ) : (
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {sortedUsers.map((p) => (
                  <li key={p.id}>
                    <Card className="flex items-center gap-3 p-3.5">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
                        <UserRound className="h-5 w-5" aria-hidden />
                      </span>
                      <div className="flex min-w-0 flex-1 flex-col">
                        <span className="truncate text-sm font-semibold text-foreground">{p.name}</span>
                        <span className="truncate text-xs text-muted">{p.email}</span>
                      </div>
                      <span className="flex shrink-0 items-center gap-1 rounded-full bg-surface-muted px-2.5 py-1 text-xs font-medium text-muted">
                        <ShieldCheck className="h-3.5 w-3.5" aria-hidden />
                        {ROLE_LABELS[p.role]}
                      </span>
                    </Card>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ) : null}
      </div>

      <Modal open={userModalOpen} titulo="Agregar usuario" onClose={() => setUserModalOpen(false)}>
        <div className="flex flex-col gap-4">
          <Field label="Nombre" htmlFor="u-nombre" required>
            <Input
              id="u-nombre"
              value={userForm.nombre}
              onChange={(e) => setUserForm((f) => ({ ...f, nombre: e.target.value }))}
            />
          </Field>
          <Field label="Teléfono" htmlFor="u-telefono" required>
            <Input
              id="u-telefono"
              type="tel"
              inputMode="tel"
              value={userForm.telefono}
              onChange={(e) => setUserForm((f) => ({ ...f, telefono: e.target.value }))}
            />
          </Field>
          <Field label="Correo" htmlFor="u-email" required>
            <Input
              id="u-email"
              type="email"
              inputMode="email"
              value={userForm.email}
              onChange={(e) => setUserForm((f) => ({ ...f, email: e.target.value }))}
            />
          </Field>
          <Field label="Contraseña" htmlFor="u-password" required hint="Mínimo 6 caracteres.">
            <Input
              id="u-password"
              type="password"
              value={userForm.password}
              onChange={(e) => setUserForm((f) => ({ ...f, password: e.target.value }))}
            />
          </Field>
          <Field label="Rol" htmlFor="u-rol" required>
            <Select
              id="u-rol"
              value={userForm.role}
              onChange={(e) => setUserForm((f) => ({ ...f, role: e.target.value as Role }))}
            >
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r]}
                </option>
              ))}
            </Select>
          </Field>

          {userError ? <p className="text-sm font-medium text-danger">{userError}</p> : null}

          <div className="flex gap-3">
            <Button variant="secondary" className="flex-1" onClick={() => setUserModalOpen(false)} disabled={creatingUser}>
              Cancelar
            </Button>
            <Button className="flex-1" onClick={handleCreateUser} disabled={creatingUser}>
              {creatingUser ? <Spinner className="h-5 w-5" /> : null}
              Crear usuario
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
