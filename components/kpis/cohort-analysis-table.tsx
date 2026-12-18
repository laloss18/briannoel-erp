import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils/cn";
import { formatNumber } from "@/lib/utils/format";
import { useCurrencyRef } from "@/lib/hooks/use-currency-ref";
import { ROLE_LABELS } from "@/lib/utils/labels";
import type { BppDimension, BppMode, BppPerson } from "@/lib/domain/kpis";
import type { Profile } from "@/types";

function getBilledAmount(person: BppPerson, mode: BppMode): number {
  return mode === "base" ? person.facturadoBase : person.facturadoBase + person.recargoGenerado;
}

function getCollectedAmount(person: BppPerson, mode: BppMode): number {
  return mode === "base" ? person.cobradoBase : person.cobrado;
}

function getPendingAmount(person: BppPerson, mode: BppMode): number {
  return mode === "base" ? person.porCobrarBase : person.porCobrar;
}

function getCompliancePct(person: BppPerson, mode: BppMode): number {
  const billed = getBilledAmount(person, mode);
  if (billed <= 0) return 0;
  return Math.max(0, Math.min(100, (getCollectedAmount(person, mode) / billed) * 100));
}

export interface CohortAnalysisTableProps {
  personas: BppPerson[];
  perfiles: Map<string, Profile>;
  dimension: BppDimension;
  modo: BppMode;
}

export function CohortAnalysisTable({
  personas: people,
  perfiles: profiles,
  dimension,
  modo: mode,
}: CohortAnalysisTableProps) {
  const { formatRef, currencyRef } = useCurrencyRef();

  if (people.length === 0) {
    return (
      <p className="py-6 text-center text-sm text-muted">
        Sin pedidos entregados en el período seleccionado.
      </p>
    );
  }

  const sortedPeople = [...people].sort((a, b) => {
    if (a.id === "sin_asignar") return -1;
    if (b.id === "sin_asignar") return 1;
    return getPendingAmount(b, mode) - getPendingAmount(a, mode);
  });

  return (
    <div>
      <div className="hidden md:block -mx-4 px-4 scroll-fade-x">
        <table className="w-full min-w-[680px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-border text-xs font-semibold uppercase tracking-wide text-muted">
              <th className="py-2 pr-3 text-left font-semibold">
                {dimension === "cobrador" ? "Cobrador" : "Supervisor"}
              </th>
              <th className="px-2 py-2 text-right font-semibold">Pedidos</th>
              <th className="px-2 py-2 text-right font-semibold">Facturado</th>
              <th className="px-2 py-2 text-right font-semibold">Cobrado</th>
              <th className="px-2 py-2 text-right font-semibold">
                Promedio/ped. ({currencyRef === "EUR" ? "€" : "$"})
              </th>
              <th className="px-2 py-2 text-right font-semibold">Pendiente</th>
              <th className="py-2 pl-2 text-right font-semibold">% Cumplimiento</th>
            </tr>
          </thead>
          <tbody>
            {sortedPeople.map((person) => {
              const profile = profiles.get(person.id);
              const isUnassigned = person.id === "sin_asignar";
              const name = isUnassigned ? "Sin asignar" : (profile?.name ?? "Usuario");
              const billed = getBilledAmount(person, mode);
              const collected = getCollectedAmount(person, mode);
              const pending = getPendingAmount(person, mode);
              const compliance = getCompliancePct(person, mode);
              const personBpp = person.pedidos > 0 ? collected / person.pedidos : 0;

              return (
                <tr
                  key={person.id}
                  className={cn(
                    "border-b border-border/50 transition-colors last:border-b-0",
                    isUnassigned ? "bg-warning-soft/40" : "hover:bg-surface-muted/40",
                  )}
                >
                  <td className="py-2.5 pr-3">
                    <span className="block font-medium text-foreground">{name}</span>
                    {isUnassigned ? (
                      <span className="mt-1 flex flex-wrap items-center gap-1.5">
                        <Badge tone="warning" size="sm">
                          <AlertTriangle className="h-3 w-3" aria-hidden />
                          Sin responsable
                        </Badge>
                        <Link
                          href="/pedidos?sinCobrador=1"
                          className="text-xs font-semibold text-primary underline-offset-2 hover:underline"
                        >
                          Reasignar
                        </Link>
                      </span>
                    ) : (
                      <span className="block text-xs text-muted tabular-nums">
                        {profile ? ROLE_LABELS[profile.role] : "—"} · {formatNumber(person.clientes)}{" "}
                        clientes
                      </span>
                    )}
                  </td>
                  <td className="px-2 py-2.5 text-right font-mono tabular-nums text-foreground">
                    {formatNumber(person.pedidos)}
                  </td>
                  <td className="px-2 py-2.5 text-right font-mono tabular-nums text-foreground">
                    {formatRef(billed)}
                  </td>
                  <td className="px-2 py-2.5 text-right font-mono tabular-nums font-semibold text-success">
                    {formatRef(collected)}
                  </td>
                  <td className="px-2 py-2.5 text-right font-mono tabular-nums font-medium text-foreground">
                    {formatRef(personBpp)}
                  </td>
                  <td
                    className={cn(
                      "px-2 py-2.5 text-right font-mono tabular-nums font-semibold",
                      pending > 0 ? "text-warning" : "text-muted",
                    )}
                  >
                    {formatRef(pending)}
                  </td>
                  <td
                    className={cn(
                      "py-2.5 pl-2 text-right font-mono tabular-nums font-bold",
                      compliance >= 80
                        ? "text-success"
                        : compliance >= 50
                          ? "text-warning"
                          : "text-danger",
                    )}
                  >
                    {formatNumber(Math.round(compliance))}%
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="flex flex-col gap-3 md:hidden">
        {sortedPeople.map((person) => {
          const profile = profiles.get(person.id);
          const isUnassigned = person.id === "sin_asignar";
          const name = isUnassigned ? "Sin asignar" : (profile?.name ?? "Usuario");
          const billed = getBilledAmount(person, mode);
          const collected = getCollectedAmount(person, mode);
          const pending = getPendingAmount(person, mode);
          const compliance = getCompliancePct(person, mode);
          const personBpp = person.pedidos > 0 ? collected / person.pedidos : 0;
          const complianceTone =
            compliance >= 80 ? "success" : compliance >= 50 ? "warning" : "danger";

          return (
            <div
              key={person.id}
              className={cn(
                "flex flex-col gap-2.5 rounded-xl border p-3 transition-colors",
                isUnassigned
                  ? "border-warning/60 bg-warning-soft/30"
                  : "border-border/70 bg-surface",
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <span className="font-semibold text-sm text-foreground block break-words">
                    {name}
                  </span>
                  {isUnassigned ? (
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
                    <span className="text-xs text-muted tabular-nums">
                      {profile ? ROLE_LABELS[profile.role] : "—"} · {formatNumber(person.clientes)}{" "}
                      clientes · {formatNumber(person.pedidos)} ped.
                    </span>
                  )}
                </div>
                <Badge tone={complianceTone} className="shrink-0 font-mono tabular-nums font-bold">
                  {formatNumber(Math.round(compliance))}%
                </Badge>
              </div>

              <div className="h-2 w-full overflow-hidden rounded-full bg-surface-muted">
                <div
                  className={cn(
                    "h-full rounded-full transition-all duration-300",
                    compliance >= 80
                      ? "bg-success"
                      : compliance >= 50
                        ? "bg-warning"
                        : "bg-danger",
                  )}
                  style={{ width: `${Math.min(100, Math.max(compliance, 2))}%` }}
                />
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="flex flex-col rounded-lg bg-surface-muted/50 p-2">
                  <span className="text-xs text-muted font-medium">Cobrado</span>
                  <span className="text-sm font-bold font-mono tabular-nums text-success">{formatRef(collected)}</span>
                  <span className="text-xs font-mono tabular-nums text-muted">
                    Prom.: {formatRef(personBpp)}/ped.
                  </span>
                </div>
                <div className="flex flex-col rounded-lg bg-surface-muted/50 p-2">
                  <span className="text-xs text-muted font-medium">Facturado / Saldo</span>
                  <span className="text-sm font-semibold font-mono tabular-nums text-foreground">{formatRef(billed)}</span>
                  <span
                    className={cn(
                      "text-xs font-semibold font-mono tabular-nums",
                      pending > 0 ? "text-warning" : "text-muted",
                    )}
                  >
                    Pendiente: {formatRef(pending)}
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
