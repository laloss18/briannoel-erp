"use client";

import { useEffect, useState } from "react";
import { Check, Package, Plus, ShieldCheck, UserRound } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { PageHeader } from "@/components/ui/page-header";
import { LoadingScreen, Spinner } from "@/components/ui/spinner";
import { getDataProvider } from "@/lib/data";
import { ROLE_LABELS } from "@/lib/labels";
import { useSession } from "@/lib/session/session-provider";
import type { Profile, Role } from "@/types";
import { PRODUCTO, ROLES } from "@/types";

interface FormUsuario {
  nombre: string;
  telefono: string;
  email: string;
  password: string;
  role: Role;
}

const USUARIO_VACIO: FormUsuario = {
  nombre: "",
  telefono: "",
  email: "",
  password: "",
  role: "promotor",
};

export default function AjustesPage() {
  const { user, updateUser } = useSession();

  const [nombre, setNombre] = useState("");
  const [telefono, setTelefono] = useState("");
  const [email, setEmail] = useState("");
  const [guardandoPerfil, setGuardandoPerfil] = useState(false);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [errorPerfil, setErrorPerfil] = useState<string | null>(null);

  const [profiles, setProfiles] = useState<Profile[] | null>(null);
  const [modal, setModal] = useState(false);
  const [formUsuario, setFormUsuario] = useState<FormUsuario>(USUARIO_VACIO);
  const [creando, setCreando] = useState(false);
  const [errorUsuario, setErrorUsuario] = useState<string | null>(null);

  const [precioCredito, setPrecioCredito] = useState("");
  const [precioContado, setPrecioContado] = useState("");
  const [guardandoPrecios, setGuardandoPrecios] = useState(false);
  const [mensajePrecios, setMensajePrecios] = useState<string | null>(null);
  const [errorPrecios, setErrorPrecios] = useState<string | null>(null);

  const puedeGestionarUsuarios = user?.role === "admin" || user?.role === "owner";

  useEffect(() => {
    if (!user) return;
    let activo = true;
    getDataProvider()
      .getPerfil(user.id)
      .then((perfil) => {
        if (!activo || !perfil) return;
        setNombre(perfil.name);
        setTelefono(perfil.phone);
        setEmail(perfil.email);
      });
    return () => {
      activo = false;
    };
  }, [user]);

  useEffect(() => {
    if (!puedeGestionarUsuarios) return;
    let activo = true;
    const provider = getDataProvider();
    Promise.all([provider.listProfiles(), provider.getConfig()]).then(([p, cfg]) => {
      if (!activo) return;
      setProfiles(p);
      const rowCredito = cfg.find((c) => c.clave === "precio_unitario_credito");
      const rowContado = cfg.find((c) => c.clave === "precio_unitario_contado");
      if (rowCredito && typeof rowCredito.valor === "number") {
        setPrecioCredito(String(rowCredito.valor));
      } else {
        setPrecioCredito("2");
      }
      if (rowContado && typeof rowContado.valor === "number") {
        setPrecioContado(String(rowContado.valor));
      } else {
        setPrecioContado("2");
      }
    });
    return () => {
      activo = false;
    };
  }, [puedeGestionarUsuarios]);

  if (!user) return <LoadingScreen />;

  async function guardarPerfil() {
    setMensaje(null);
    setErrorPerfil(null);
    if (!nombre.trim()) {
      setErrorPerfil("Escribe tu nombre.");
      return;
    }
    if (!email.trim()) {
      setErrorPerfil("Escribe tu correo.");
      return;
    }
    setGuardandoPerfil(true);
    try {
      const actualizado = await getDataProvider().updatePerfil(user!.id, {
        name: nombre.trim(),
        phone: telefono.trim(),
        email: email.trim(),
      });
      updateUser(actualizado);
      setMensaje("Tus datos se guardaron correctamente.");
    } finally {
      setGuardandoPerfil(false);
    }
  }

  async function crearUsuario() {
    setErrorUsuario(null);
    if (!formUsuario.nombre.trim()) return setErrorUsuario("Escribe el nombre.");
    if (!formUsuario.telefono.trim()) return setErrorUsuario("Escribe el teléfono.");
    if (!formUsuario.email.trim()) return setErrorUsuario("Escribe el correo.");
    if (formUsuario.password.length < 6) {
      return setErrorUsuario("La contraseña debe tener al menos 6 caracteres.");
    }
    setCreando(true);
    try {
      await getDataProvider().createUsuario({
        nombre: formUsuario.nombre.trim(),
        telefono: formUsuario.telefono.trim(),
        email: formUsuario.email.trim(),
        password: formUsuario.password,
        role: formUsuario.role,
      });
      const p = await getDataProvider().listProfiles();
      setProfiles(p);
      setFormUsuario(USUARIO_VACIO);
      setModal(false);
    } finally {
      setCreando(false);
    }
  }

  async function guardarPrecios(e: React.FormEvent) {
    e.preventDefault();
    setMensajePrecios(null);
    setErrorPrecios(null);
    const nCredito = Number(precioCredito.replace(",", "."));
    const nContado = Number(precioContado.replace(",", "."));
    if (!Number.isFinite(nCredito) || nCredito <= 0) {
      setErrorPrecios("Ingresa un precio válido a crédito.");
      return;
    }
    if (!Number.isFinite(nContado) || nContado <= 0) {
      setErrorPrecios("Ingresa un precio válido a contado.");
      return;
    }
    setGuardandoPrecios(true);
    try {
      const provider = getDataProvider();
      await provider.updateConfigClave("precio_unitario_credito", nCredito);
      await provider.updateConfigClave("precio_unitario_contado", nContado);
      setMensajePrecios("Precios actualizados exitosamente.");
    } catch {
      setErrorPrecios("No se pudieron guardar los precios. Intenta de nuevo.");
    } finally {
      setGuardandoPrecios(false);
    }
  }

  const listaUsuarios = (profiles ?? []).slice().sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Ajustes" />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="flex flex-col gap-3 lg:col-span-5">
          <h2 className="text-lg font-semibold text-foreground">Mis datos</h2>
          <Card className="flex flex-col gap-4 p-4 sm:p-5">
            <Field label="Nombre" htmlFor="nombre" required>
              <Input id="nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} />
            </Field>
            <Field label="Teléfono" htmlFor="telefono">
              <Input
                id="telefono"
                type="tel"
                inputMode="tel"
                value={telefono}
                onChange={(e) => setTelefono(e.target.value)}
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

            {errorPerfil ? <p className="text-sm font-medium text-danger">{errorPerfil}</p> : null}
            {mensaje ? (
              <p className="flex items-center gap-1.5 text-sm font-medium text-success">
                <Check className="h-4 w-4" aria-hidden />
                {mensaje}
              </p>
            ) : null}

            <Button size="lg" fullWidth onClick={guardarPerfil} disabled={guardandoPerfil}>
              {guardandoPerfil ? <Spinner className="h-5 w-5" /> : null}
              Guardar mis datos
            </Button>
          </Card>
        </section>

        {puedeGestionarUsuarios ? (
          <section className="flex flex-col gap-3 lg:col-span-7">
            <div>
              <h2 className="text-lg font-semibold text-foreground">Precios de venta de productos</h2>
              <p className="text-xs text-muted">Configuración de precios unitarios base por tipo de venta</p>
            </div>

            <Card className="flex flex-col gap-4 p-4 sm:p-5">
              <div className="flex items-start justify-between gap-3 border-b border-border/60 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary-soft text-primary">
                    <Package className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-foreground">{PRODUCTO}</p>
                    <p className="text-xs text-muted">Producto principal del catálogo</p>
                  </div>
                </div>
                <Badge tone="success" size="sm">
                  Catálogo activo
                </Badge>
              </div>

              <form onSubmit={guardarPrecios} className="flex flex-col gap-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Field label="Precio a Crédito ($ USD por caja)" htmlFor="precio-credito" required>
                    <Input
                      id="precio-credito"
                      type="number"
                      step="0.01"
                      min="0.01"
                      value={precioCredito}
                      onChange={(e) => setPrecioCredito(e.target.value)}
                    />
                  </Field>
                  <Field label="Precio a Contado ($ USD por caja)" htmlFor="precio-contado" required>
                    <Input
                      id="precio-contado"
                      type="number"
                      step="0.01"
                      min="0.01"
                      value={precioContado}
                      onChange={(e) => setPrecioContado(e.target.value)}
                    />
                  </Field>
                </div>

                {errorPrecios ? <p className="text-xs font-medium text-danger">{errorPrecios}</p> : null}
                {mensajePrecios ? (
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-success">
                    <Check className="h-4 w-4" aria-hidden="true" />
                    {mensajePrecios}
                  </p>
                ) : null}

                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  className="min-h-11 text-xs font-bold gap-2 self-start"
                  disabled={guardandoPrecios}
                >
                  {guardandoPrecios ? <Spinner className="h-4 w-4" /> : <Check className="h-4 w-4" />}
                  Guardar precios
                </Button>
              </form>
            </Card>

            <div className="flex items-center justify-between gap-3 pt-3">
              <h2 className="text-lg font-semibold text-foreground">Usuarios ({listaUsuarios.length})</h2>
              <Button size="sm" onClick={() => setModal(true)}>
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
                {listaUsuarios.map((p) => (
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

      <Modal open={modal} titulo="Agregar usuario" onClose={() => setModal(false)}>
        <div className="flex flex-col gap-4">
          <Field label="Nombre" htmlFor="u-nombre" required>
            <Input
              id="u-nombre"
              value={formUsuario.nombre}
              onChange={(e) => setFormUsuario((f) => ({ ...f, nombre: e.target.value }))}
            />
          </Field>
          <Field label="Teléfono" htmlFor="u-telefono" required>
            <Input
              id="u-telefono"
              type="tel"
              inputMode="tel"
              value={formUsuario.telefono}
              onChange={(e) => setFormUsuario((f) => ({ ...f, telefono: e.target.value }))}
            />
          </Field>
          <Field label="Correo" htmlFor="u-email" required>
            <Input
              id="u-email"
              type="email"
              inputMode="email"
              value={formUsuario.email}
              onChange={(e) => setFormUsuario((f) => ({ ...f, email: e.target.value }))}
            />
          </Field>
          <Field label="Contraseña" htmlFor="u-password" required hint="Mínimo 6 caracteres.">
            <Input
              id="u-password"
              type="password"
              value={formUsuario.password}
              onChange={(e) => setFormUsuario((f) => ({ ...f, password: e.target.value }))}
            />
          </Field>
          <Field label="Rol" htmlFor="u-rol" required>
            <Select
              id="u-rol"
              value={formUsuario.role}
              onChange={(e) => setFormUsuario((f) => ({ ...f, role: e.target.value as Role }))}
            >
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r]}
                </option>
              ))}
            </Select>
          </Field>

          {errorUsuario ? <p className="text-sm font-medium text-danger">{errorUsuario}</p> : null}

          <div className="flex gap-3">
            <Button variant="secondary" className="flex-1" onClick={() => setModal(false)} disabled={creando}>
              Cancelar
            </Button>
            <Button className="flex-1" onClick={crearUsuario} disabled={creando}>
              {creando ? <Spinner className="h-5 w-5" /> : null}
              Crear usuario
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
