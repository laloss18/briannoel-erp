"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  ClipboardCheck,
  Clock,
  Package,
  PackagePlus,
  Pencil,
  Receipt,
  Truck,
  UserPlus,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { Segmented } from "@/components/ui/segmented";
import { Spinner } from "@/components/ui/spinner";
import { TasaModal } from "@/components/tasa/tasa-modal";
import { ROLE_LABELS } from "@/lib/labels";
import type { AppRoute } from "@/lib/navigation";
import { puedeEditarTasa } from "@/lib/permisos";
import { useSession } from "@/lib/session/session-provider";
import { useDashboard } from "@/lib/hooks/use-dashboard";
import { cn } from "@/lib/cn";
import type { Role } from "@/types";

interface Accion {
  href: AppRoute;
  label: string;
  descripcion: string;
  icon: LucideIcon;
}

const ACCIONES: Record<Role, Accion[]> = {
  promotor: [
    { href: "/pedidos/nuevo", label: "Registrar pedido", descripcion: "Crear venta en ruta", icon: PackagePlus },
    { href: "/clientes/nuevo", label: "Capturar cliente", descripcion: "Registrar nuevo negocio", icon: UserPlus },
    { href: "/clientes", label: "Ver mis clientes", descripcion: "Consultar cartera", icon: Users },
    { href: "/pedidos", label: "Mis pedidos", descripcion: "Seguimiento de pedidos", icon: Package },
  ],
  cobrador: [
    { href: "/cobros", label: "Cobrar factura", descripcion: "Registrar pago de cliente", icon: Wallet },
    { href: "/pedidos", label: "Pedidos por cobrar", descripcion: "Cartera asignada", icon: Package },
    { href: "/clientes", label: "Clientes asignados", descripcion: "Directorio de contactos", icon: Users },
    { href: "/kpis", label: "Índice de cobro", descripcion: "Mis metas de recaudación", icon: BarChart3 },
  ],
  supervisor: [
    { href: "/pedidos", label: "Evaluar pedidos", descripcion: "Aprobar o entregar pedidos", icon: ClipboardCheck },
    { href: "/stock", label: "Stock de vehículo", descripcion: "Carga y descarga de cajas", icon: Truck },
    { href: "/cobros", label: "Cobros en ruta", descripcion: "Supervisar recaudación", icon: Wallet },
    { href: "/kpis", label: "KPIs y BPP", descripcion: "Rendimiento y cobranza", icon: BarChart3 },
  ],
  admin: [
    { href: "/pedidos", label: "Pedidos", descripcion: "Control de ventas", icon: Package },
    { href: "/cobros", label: "Cobranzas", descripcion: "Conciliación y pagos", icon: Wallet },
    { href: "/stock", label: "Inventario", descripcion: "Vehículos y almacén", icon: Truck },
    { href: "/kpis", label: "Dashboard KPIs", descripcion: "Análisis gerencial", icon: BarChart3 },
  ],
  owner: [
    { href: "/pedidos", label: "Pedidos", descripcion: "Control de ventas", icon: Package },
    { href: "/cobros", label: "Cobranzas", descripcion: "Conciliación y pagos", icon: Wallet },
    { href: "/stock", label: "Inventario", descripcion: "Vehículos y almacén", icon: Truck },
    { href: "/kpis", label: "Dashboard KPIs", descripcion: "Análisis gerencial", icon: BarChart3 },
  ],
};

function primerNombre(nombre: string): string {
  return nombre.trim().split(/\s+/)[0] ?? nombre;
}

export default function HomePage() {
  const { user } = useSession();
  const [modalTasa, setModalTasa] = useState(false);
  const {
    stats,
    jornadaItems,
    totalItems,
    cantPedidos,
    cantCobros,
    tabInbox,
    setTabInbox,
    itemsAtencion,
    tasaActual,
    loading,
  } = useDashboard(user);

  if (!user) return null;

  const acciones = ACCIONES[user.role];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={`Hola, ${primerNombre(user.name)}`}
        subtitle={`${ROLE_LABELS[user.role]} — Briannoel ERP`}
        action={
          tasaActual ? (
            <button
              type="button"
              onClick={() => puedeEditarTasa(user.role) && setModalTasa(true)}
              className={cn(
                "flex items-center gap-1.5 rounded-full border border-border/80 bg-surface px-3 py-1.5 shadow-2xs text-left",
                puedeEditarTasa(user.role) &&
                  "cursor-pointer hover:border-primary/50 transition-colors",
              )}
              title={
                puedeEditarTasa(user.role) ? "Haz clic para actualizar la tasa" : undefined
              }
            >
              <span className="h-2 w-2 rounded-full bg-success animate-pulse" />
              <span className="text-xs font-semibold text-muted">Tasa del día:</span>
              <strong className="text-xs font-bold text-foreground font-mono">
                1$ = {tasaActual.tasa.toFixed(2)} Bs
              </strong>
              {puedeEditarTasa(user.role) ? (
                <Pencil className="h-3 w-3 text-muted ml-0.5" aria-hidden="true" />
              ) : null}
            </button>
          ) : undefined
        }
      />

      {/* Grid responsivo: 1 columna en móvil, 2 columnas equilibradas en desktop */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Columna Izquierda (lg:col-span-5): Acción Hero, Requiere Atención, Resumen y Acciones Rápidas */}
        <div className="flex flex-col gap-5 lg:col-span-5">
          {/* Acción Hero Destacada para el Rol */}
          {acciones[0] ? (
            <Link
              href={acciones[0].href}
              className="group relative flex min-h-[68px] items-center justify-between gap-4 rounded-2xl bg-primary px-4 py-3.5 text-primary-foreground shadow-[0_10px_26px_-12px_rgba(37,99,235,0.85)] transition-[transform,box-shadow,filter] duration-160 ease-out hover:brightness-105 hover:-translate-y-0.5 active:scale-[0.98]"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/20 text-white shadow-2xs backdrop-blur-xs transition-transform duration-160 group-hover:scale-105">
                  {(() => {
                    const HeroIcon = acciones[0].icon;
                    return <HeroIcon className="h-6 w-6" aria-hidden />;
                  })()}
                </span>
                <div className="flex flex-col min-w-0">
                  <span className="text-base font-extrabold tracking-[-0.01em] leading-snug truncate">
                    {acciones[0].label}
                  </span>
                  <span className="text-xs text-white/80 line-clamp-1 font-medium">
                    {acciones[0].descripcion}
                  </span>
                </div>
              </div>
              <ArrowRight className="h-5 w-5 shrink-0 text-white/90 transition-transform duration-160 group-hover:translate-x-1" aria-hidden />
            </Link>
          ) : null}

          {/* Sección: Requiere tu atención */}
          {itemsAtencion && itemsAtencion.length > 0 ? (
            <section className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-bold uppercase tracking-wider text-muted flex items-center gap-1.5">
                  <AlertCircle className="h-3.5 w-3.5 text-warning" aria-hidden />
                  Requiere tu atención
                </h2>
                <span className="text-xs font-bold text-warning font-mono bg-warning-soft px-2 py-0.5 rounded-full">
                  {itemsAtencion.length}
                </span>
              </div>
              <div className="flex flex-col gap-2">
                {itemsAtencion.map((item) => (
                  <Link
                    key={item.id}
                    href={item.href}
                    className="group flex items-center justify-between gap-3 rounded-xl border border-border/80 bg-surface p-3 transition-[transform,box-shadow,border-color] duration-160 ease-out hover:-translate-y-0.5 hover:shadow-card hover:border-border-strong active:scale-[0.99]"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={cn(
                          "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-xs font-bold",
                          item.tone === "danger"
                            ? "bg-danger-soft text-danger"
                            : item.tone === "warning"
                              ? "bg-warning-soft text-warning"
                              : "bg-info-soft text-info",
                        )}
                      >
                        {item.count}
                      </span>
                      <div className="flex flex-col min-w-0">
                        <span className="text-sm font-bold text-foreground truncate">
                          {item.titulo}
                        </span>
                        <span className="text-xs text-muted truncate">
                          {item.descripcion}
                        </span>
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 shrink-0 text-muted transition-transform group-hover:translate-x-1 group-hover:text-foreground" aria-hidden />
                  </Link>
                ))}
              </div>
            </section>
          ) : null}

          {/* Resumen del día */}
          <section className="flex flex-col gap-2.5">
            <h2 className="text-xs font-bold uppercase tracking-wider text-muted">Resumen del día</h2>
            <div className="grid grid-cols-2 gap-3">
              {stats
                ? stats.map((stat) => (
                    <Card
                      key={stat.label}
                      className="flex flex-col justify-between gap-1 p-3.5 transition-[transform,box-shadow,border-color] duration-160 ease-out hover:shadow-card hover:border-border-strong"
                    >
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                        {stat.label}
                      </p>
                      <p className="text-xl sm:text-2xl font-extrabold tracking-tight text-foreground">
                        {stat.value}
                      </p>
                    </Card>
                  ))
                : Array.from({ length: 4 }).map((_, i) => (
                    <Card key={i} className="flex h-20 items-center justify-center p-4">
                      <Spinner />
                    </Card>
                  ))}
            </div>
          </section>

          {/* Acciones principales */}
          <section className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold tracking-tight text-foreground">Acciones principales</h2>
              <span className="text-xs text-muted font-medium">Acceso directo</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5">
              {acciones.slice(1).map((accion) => {
                const Icon = accion.icon;
                return (
                  <Link
                    key={accion.href + accion.label}
                    href={accion.href}
                    className="group flex min-h-[58px] items-center justify-between gap-3 rounded-xl border border-border/80 bg-surface p-3 shadow-xs transition-[transform,box-shadow,border-color] duration-160 ease-out hover:-translate-y-0.5 hover:border-border-strong hover:shadow-card active:scale-[0.985]"
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-surface-muted text-primary border border-border/60 transition-transform duration-160 group-hover:scale-105">
                        <Icon className="h-5 w-5" aria-hidden />
                      </span>
                      <div className="flex flex-col">
                        <span className="text-sm font-bold text-foreground tracking-[-0.01em]">
                          {accion.label}
                        </span>
                        <span className="text-xs text-muted line-clamp-1">
                          {accion.descripcion}
                        </span>
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 shrink-0 text-subtle transition-transform duration-160 group-hover:translate-x-0.5 group-hover:text-primary" aria-hidden />
                  </Link>
                );
              })}
            </div>
          </section>
        </div>

        {/* Columna Derecha (lg:col-span-7): Inbox de la jornada */}
        <section className="flex flex-col gap-3 lg:col-span-7">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold tracking-tight text-foreground flex items-center gap-2">
                <span>Bandeja de la jornada</span>
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-primary-soft text-primary">
                  {totalItems}
                </span>
              </h2>
              <p className="text-xs text-muted">
                Movimientos y actividades registradas durante el turno de hoy
              </p>
            </div>

            {/* Selector accesible de pestañas con área táctil >= 40px */}
            <Segmented
              ariaLabel="Filtrar bandeja de la jornada"
              value={tabInbox}
              onChange={setTabInbox}
              className="self-start sm:self-auto"
              options={[
                { value: "todos", label: `Todos (${totalItems})` },
                { value: "pedidos", label: `Pedidos (${cantPedidos})` },
                ...(user.role !== "promotor"
                  ? [{ value: "cobros" as const, label: `Cobros (${cantCobros})` }]
                  : []),
              ]}
            />
          </div>

          {/* Lista de actividades */}
          <div className="flex flex-col gap-2.5">
            {loading ? (
              <Card className="flex h-32 items-center justify-center p-4">
                <Spinner />
              </Card>
            ) : jornadaItems.length === 0 ? (
              <Card className="flex flex-col items-center justify-center gap-2 p-8 text-center bg-surface-muted/30">
                <Clock className="h-8 w-8 text-muted/60" aria-hidden />
                <p className="text-sm font-semibold text-foreground">
                  Sin movimientos registrados hoy todavía
                </p>
                <p className="text-xs text-muted max-w-sm">
                  A medida que se carguen pedidos o cobros durante la jornada, aparecerán aquí para fácil consulta y auditoría.
                </p>
              </Card>
            ) : (
              jornadaItems.map((item) => (
                <Link
                  key={item.id}
                  href={item.href}
                  className="group flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-border/80 bg-surface p-3.5 shadow-xs transition-all duration-160 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-card active:scale-[0.99]"
                >
                  <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
                    <div
                      className={cn(
                        "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl",
                        item.tipo === "pedido"
                          ? "bg-primary-soft text-primary"
                          : "bg-success-soft text-success",
                      )}
                    >
                      {item.tipo === "pedido" ? (
                        <Package className="h-4.5 w-4.5" aria-hidden />
                      ) : (
                        <Receipt className="h-4.5 w-4.5" aria-hidden />
                      )}
                    </div>
                    <div className="flex flex-col min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-bold text-foreground truncate">
                          {item.titulo}
                        </span>
                        <Badge tone={item.badgeTone} className="capitalize text-xs py-0 px-2 font-medium">
                          {item.badgeLabel}
                        </Badge>
                      </div>
                      <span className="text-xs text-muted mt-0.5 truncate">
                        {item.subtitulo}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3 border-t border-border/40 sm:border-0 pt-2 sm:pt-0">
                    {item.montoPrincipal && (
                      <div className="flex flex-col sm:text-right">
                        <span className="text-sm font-bold tracking-tight text-foreground">
                          {item.montoPrincipal}
                        </span>
                        {item.montoSecundario && (
                          <span className="text-xs font-medium text-muted">
                            {item.montoSecundario}
                          </span>
                        )}
                      </div>
                    )}
                    <ArrowRight className="h-4 w-4 shrink-0 text-subtle transition-transform duration-160 group-hover:translate-x-1 group-hover:text-primary" aria-hidden />
                  </div>
                </Link>
              ))
            )}
          </div>
        </section>
      </div>

      {puedeEditarTasa(user.role) ? (
        <TasaModal
          open={modalTasa}
          onClose={() => setModalTasa(false)}
          tasaActual={tasaActual?.tasa}
          onActualizado={() => {
            window.location.reload();
          }}
        />
      ) : null}
    </div>
  );
}
