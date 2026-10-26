import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/cn";
import { numero, usd } from "@/lib/format";
import { ROLE_LABELS } from "@/lib/labels";
import type { BppDimension, BppModo, BppPersona } from "@/lib/kpis";
import type { Profile } from "@/types";

function facturadoDe(persona: BppPersona, modo: BppModo): number {
  return modo === "base" ? persona.facturadoBase : persona.facturadoBase + persona.recargoGenerado;
}

function cobradoDe(persona: BppPersona, modo: BppModo): number {
  return modo === "base" ? persona.cobradoBase : persona.cobrado;
}

function pendienteDe(persona: BppPersona, modo: BppModo): number {
  return modo === "base" ? persona.porCobrarBase : persona.porCobrar;
}

function cumplimientoDe(persona: BppPersona, modo: BppModo): number {
  const facturado = facturadoDe(persona, modo);
  if (facturado <= 0) return 0;
  return Math.max(0, Math.min(100, (cobradoDe(persona, modo) / facturado) * 100));
}

export interface CohortAnalysisTableProps {
  personas: BppPersona[];
  perfiles: Map<string, Profile>;
  dimension: BppDimension;
  modo: BppModo;
}

export function CohortAnalysisTable({
  personas,
  perfiles,
  dimension,
  modo,
}: CohortAnalysisTableProps) {
  if (personas.length === 0) {
    return (
      <p className="py-6 text-center text-sm text-muted">
        Sin pedidos entregados en el período seleccionado.
      </p>
    );
  }

  const ordenadas = [...personas].sort((a, b) => {
    if (a.id === "sin_asignar") return -1;
    if (b.id === "sin_asignar") return 1;
    return pendienteDe(b, modo) - pendienteDe(a, modo);
  });

  return (
    <div>
      {/* Vista desktop / tablet: tabla estructurada */}
      <div className="hidden md:block -mx-4 overflow-x-auto px-4">
        <table className="w-full min-w-[680px] border-collapse text-sm">
          <thead>
            <tr className="text-xs font-semibold uppercase tracking-wide text-muted">
              <th className="py-2 pr-3 text-left font-semibold">
                {dimension === "cobrador" ? "Cobrador" : "Supervisor"}
              </th>
              <th className="px-2 py-2 text-right font-semibold">Pedidos</th>
              <th className="px-2 py-2 text-right font-semibold">Facturado</th>
              <th className="px-2 py-2 text-right font-semibold">Cobrado</th>
              <th className="px-2 py-2 text-right font-semibold">BPP ($/ped.)</th>
              <th className="px-2 py-2 text-right font-semibold">Pendiente</th>
              <th className="py-2 pl-2 text-right font-semibold">% Cumplimiento</th>
            </tr>
          </thead>
          <tbody>
            {ordenadas.map((persona) => {
              const perfil = perfiles.get(persona.id);
              const sinAsignar = persona.id === "sin_asignar";
              const nombre = sinAsignar ? "Sin asignar" : (perfil?.name ?? "Usuario");
              const facturado = facturadoDe(persona, modo);
              const cobrado = cobradoDe(persona, modo);
              const pendiente = pendienteDe(persona, modo);
              const cumplimiento = cumplimientoDe(persona, modo);
              const bppPersona = persona.pedidos > 0 ? cobrado / persona.pedidos : 0;

              return (
                <tr
                  key={persona.id}
                  className={cn(
                    "border-b border-border/50 transition-colors last:border-b-0",
                    sinAsignar ? "bg-warning-soft/40" : "hover:bg-surface-muted/40",
                  )}
                >
                  <td className="py-2.5 pr-3">
                    <span className="block truncate font-medium text-foreground">{nombre}</span>
                    {sinAsignar ? (
                      <span className="mt-1 flex flex-wrap items-center gap-1.5">
                        <Badge tone="warning" size="sm">
                          <AlertTriangle className="h-3 w-3" aria-hidden />
                          Sin responsable
                        </Badge>
                        <Link
                          href="/pedidos?sinCobrador=1"
                          className="text-[11px] font-semibold text-primary underline-offset-2 hover:underline"
                        >
                          Reasignar
                        </Link>
                      </span>
                    ) : (
                      <span className="block text-xs text-muted">
                        {perfil ? ROLE_LABELS[perfil.role] : "—"} · {numero(persona.clientes)} clientes
                      </span>
                    )}
                  </td>
                  <td className="px-2 py-2.5 text-right tabular-nums text-foreground">
                    {numero(persona.pedidos)}
                  </td>
                  <td className="px-2 py-2.5 text-right tabular-nums text-foreground">
                    {usd(facturado)}
                  </td>
                  <td className="px-2 py-2.5 text-right tabular-nums font-semibold text-success">
                    {usd(cobrado)}
                  </td>
                  <td className="px-2 py-2.5 text-right tabular-nums font-medium text-foreground">
                    {usd(bppPersona)}
                  </td>
                  <td
                    className={cn(
                      "px-2 py-2.5 text-right tabular-nums font-semibold",
                      pendiente > 0 ? "text-warning" : "text-muted",
                    )}
                  >
                    {usd(pendiente)}
                  </td>
                  <td
                    className={cn(
                      "py-2.5 pl-2 text-right tabular-nums font-bold",
                      cumplimiento >= 80
                        ? "text-success"
                        : cumplimiento >= 50
                          ? "text-warning"
                          : "text-danger",
                    )}
                  >
                    {numero(Math.round(cumplimiento))}%
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Vista móvil: tarjetas apiladas fluidas y legibles */}
      <div className="flex flex-col gap-3 md:hidden">
        {ordenadas.map((persona) => {
          const perfil = perfiles.get(persona.id);
          const sinAsignar = persona.id === "sin_asignar";
          const nombre = sinAsignar ? "Sin asignar" : (perfil?.name ?? "Usuario");
          const facturado = facturadoDe(persona, modo);
          const cobrado = cobradoDe(persona, modo);
          const pendiente = pendienteDe(persona, modo);
          const cumplimiento = cumplimientoDe(persona, modo);
          const bppPersona = persona.pedidos > 0 ? cobrado / persona.pedidos : 0;
          const toneCumplimiento =
            cumplimiento >= 80 ? "success" : cumplimiento >= 50 ? "warning" : "danger";

          return (
            <div
              key={persona.id}
              className={cn(
                "flex flex-col gap-2.5 rounded-xl border p-3 transition-colors",
                sinAsignar
                  ? "border-warning/60 bg-warning-soft/30"
                  : "border-border/70 bg-surface",
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <span className="truncate font-semibold text-sm text-foreground block">
                    {nombre}
                  </span>
                  {sinAsignar ? (
                    <span className="mt-1 flex items-center gap-1.5">
                      <Badge tone="warning" size="sm">
                        <AlertTriangle className="h-3 w-3" aria-hidden /> Sin responsable
                      </Badge>
                      <Link
                        href="/pedidos?sinCobrador=1"
                        className="text-xs font-semibold text-primary underline-offset-2 hover:underline"
                      >
                        Reasignar
                      </Link>
                    </span>
                  ) : (
                    <span className="text-xs text-muted">
                      {perfil ? ROLE_LABELS[perfil.role] : "—"} · {numero(persona.clientes)} clientes · {numero(persona.pedidos)} ped.
                    </span>
                  )}
                </div>
                <Badge tone={toneCumplimiento} className="shrink-0 font-bold">
                  {numero(Math.round(cumplimiento))}%
                </Badge>
              </div>

              {/* Barra de progreso */}
              <div className="h-2 w-full overflow-hidden rounded-full bg-surface-muted">
                <div
                  className={cn(
                    "h-full rounded-full transition-all duration-300",
                    cumplimiento >= 80
                      ? "bg-success"
                      : cumplimiento >= 50
                        ? "bg-warning"
                        : "bg-danger",
                  )}
                  style={{ width: `${Math.min(100, Math.max(cumplimiento, 2))}%` }}
                />
              </div>

              {/* Métricas clave */}
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="flex flex-col rounded-lg bg-surface-muted/50 p-2">
                  <span className="text-[11px] text-muted font-medium">Cobrado</span>
                  <span className="text-sm font-bold text-success">{usd(cobrado)}</span>
                  <span className="text-[10px] text-muted">BPP: {usd(bppPersona)}/ped.</span>
                </div>
                <div className="flex flex-col rounded-lg bg-surface-muted/50 p-2">
                  <span className="text-[11px] text-muted font-medium">Facturado / Saldo</span>
                  <span className="text-sm font-semibold text-foreground">{usd(facturado)}</span>
                  <span
                    className={cn(
                      "text-[10px] font-semibold",
                      pendiente > 0 ? "text-warning" : "text-muted",
                    )}
                  >
                    Pendiente: {usd(pendiente)}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
