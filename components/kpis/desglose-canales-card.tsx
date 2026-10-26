"use client";

import { useMemo } from "react";
import {
  Banknote,
  CheckCircle2,
  Coins,
  CreditCard,
  QrCode,
  ShieldAlert,
  Smartphone,
  Wallet,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { numero, pct, usd, ves } from "@/lib/format";
import { METODO_PAGO_LABELS } from "@/lib/labels";
import type { Cobro, MetodoPago } from "@/types";

interface CanalData {
  metodo: MetodoPago;
  label: string;
  totalUsd: number;
  totalOriginal: number;
  monedaOriginal: "USD" | "VES";
  count: number;
  verificadosCount: number;
  pctDelTotal: number;
  color: string;
}

const CANAL_COLORS: Record<MetodoPago, string> = {
  efectivo_usd: "bg-emerald-500",
  pago_movil: "bg-blue-500",
  transferencia: "bg-indigo-500",
  efectivo_bs: "bg-amber-500",
  zelle: "bg-purple-500",
  binance: "bg-amber-600",
};

function iconoMetodo(metodo: MetodoPago) {
  switch (metodo) {
    case "efectivo_usd":
      return <Banknote className="h-4 w-4 text-emerald-600" aria-hidden />;
    case "pago_movil":
      return <Smartphone className="h-4 w-4 text-blue-600" aria-hidden />;
    case "transferencia":
      return <CreditCard className="h-4 w-4 text-indigo-600" aria-hidden />;
    case "efectivo_bs":
      return <Coins className="h-4 w-4 text-amber-600" aria-hidden />;
    case "zelle":
      return <Wallet className="h-4 w-4 text-purple-600" aria-hidden />;
    case "binance":
      return <QrCode className="h-4 w-4 text-amber-600" aria-hidden />;
    default:
      return <Coins className="h-4 w-4 text-muted" aria-hidden />;
  }
}

export interface DesgloseCanalesCardProps {
  cobros: Cobro[];
  className?: string;
}

export function DesgloseCanalesCard({ cobros, className }: DesgloseCanalesCardProps) {
  const { canales, totalRecaudadoUsd, totalRecaudadoBs, totalTransacciones } = useMemo(() => {
    const vivos = cobros.filter((c) => c.deleted_at === null);
    const totalUsd = vivos.reduce((acc, c) => acc + c.monto_usd, 0);

    const porMetodo = new Map<
      MetodoPago,
      { totalUsd: number; totalOriginal: number; count: number; verificados: number }
    >();

    let sumBs = 0;
    for (const c of vivos) {
      const prev = porMetodo.get(c.metodo_pago) ?? {
        totalUsd: 0,
        totalOriginal: 0,
        count: 0,
        verificados: 0,
      };
      prev.totalUsd += c.monto_usd;
      prev.totalOriginal += c.monto;
      prev.count += 1;
      if (c.verificado) prev.verificados += 1;
      porMetodo.set(c.metodo_pago, prev);

      if (c.moneda === "VES" || c.metodo_pago === "pago_movil" || c.metodo_pago === "transferencia" || c.metodo_pago === "efectivo_bs") {
        sumBs += c.monto;
      }
    }

    const items: CanalData[] = [];
    for (const [metodo, data] of porMetodo.entries()) {
      if (data.count === 0) continue;
      const esVes = metodo === "pago_movil" || metodo === "transferencia" || metodo === "efectivo_bs";
      items.push({
        metodo,
        label: METODO_PAGO_LABELS[metodo] || metodo,
        totalUsd: data.totalUsd,
        totalOriginal: data.totalOriginal,
        monedaOriginal: esVes ? "VES" : "USD",
        count: data.count,
        verificadosCount: data.verificados,
        pctDelTotal: totalUsd > 0 ? (data.totalUsd / totalUsd) * 100 : 0,
        color: CANAL_COLORS[metodo] || "bg-muted",
      });
    }

    items.sort((a, b) => b.totalUsd - a.totalUsd);

    return {
      canales: items,
      totalRecaudadoUsd: totalUsd,
      totalRecaudadoBs: sumBs,
      totalTransacciones: vivos.length,
    };
  }, [cobros]);

  if (canales.length === 0) {
    return (
      <Card className={`p-4 ${className ?? ""}`}>
        <h3 className="text-base font-semibold text-foreground">Desglose por canal de recaudación</h3>
        <p className="py-6 text-center text-sm text-muted">
          No hay cobros registrados en el período seleccionado.
        </p>
      </Card>
    );
  }

  return (
    <Card className={`flex flex-col gap-4 p-4 ${className ?? ""}`}>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-base font-semibold text-foreground">
            Desglose por canal de recaudación
          </h3>
          <p className="text-xs text-muted">
            Distribución del dinero recaudado por vía de pago ({numero(totalTransacciones)} cobros)
          </p>
        </div>
        <div className="flex flex-wrap items-baseline gap-3 self-start sm:self-auto">
          <div className="flex items-baseline gap-1.5">
            <span className="text-xs font-medium text-muted">Total USD:</span>
            <span className="text-base sm:text-lg font-bold text-foreground">{usd(totalRecaudadoUsd)}</span>
          </div>
          {totalRecaudadoBs > 0 && (
            <div className="flex items-baseline gap-1.5 border-l border-border/60 pl-3">
              <span className="text-xs font-medium text-muted">Total Bancos:</span>
              <span className="text-base sm:text-lg font-bold text-primary">{ves(totalRecaudadoBs)}</span>
            </div>
          )}
        </div>
      </div>

      {/* Barra de distribución combinada */}
      <div className="flex h-3 w-full overflow-hidden rounded-full bg-surface-muted">
        {canales.map((c) => (
          <div
            key={c.metodo}
            className={`h-full ${c.color} transition-all duration-300`}
            style={{ width: `${Math.max(c.pctDelTotal, 1)}%` }}
            title={`${c.label}: ${c.monedaOriginal === "VES" ? ves(c.totalOriginal) : usd(c.totalUsd)} (${pct(c.pctDelTotal)})`}
          />
        ))}
      </div>

      {/* Lista detallada de canales */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {canales.map((c) => {
          const tasaVerificado = c.count > 0 ? (c.verificadosCount / c.count) * 100 : 0;
          return (
            <div
              key={c.metodo}
              className="flex flex-col justify-between rounded-xl border border-border/70 bg-surface p-3 transition-colors hover:bg-surface-muted/30"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-surface-muted">
                    {iconoMetodo(c.metodo)}
                  </div>
                  <span className="text-sm font-semibold text-foreground">{c.label}</span>
                </div>
                <span className="text-xs font-bold text-muted">
                  {pct(c.pctDelTotal)}
                </span>
              </div>

              <div className="mt-3 flex flex-col gap-0.5">
                <div className="flex items-baseline justify-between">
                  {/* Para canales en VES, el monto en Bolívares es el primario para cuadre bancario */}
                  {c.monedaOriginal === "VES" ? (
                    <span className="text-base font-bold text-foreground">
                      {ves(c.totalOriginal)}
                    </span>
                  ) : (
                    <span className="text-base font-bold text-foreground">
                      {usd(c.totalUsd)}
                    </span>
                  )}
                  <span className="text-xs text-muted">
                    {numero(c.count)} {c.count === 1 ? "cobro" : "cobros"}
                  </span>
                </div>
                {c.monedaOriginal === "VES" ? (
                  <span className="text-xs font-medium text-muted">
                    Ref. USD: {usd(c.totalUsd)}
                  </span>
                ) : null}
              </div>

              <div className="mt-2.5 flex items-center justify-between border-t border-border/50 pt-2 text-[11px]">
                <span className="text-muted">Verificación</span>
                {tasaVerificado >= 100 ? (
                  <Badge tone="success" className="gap-1 px-1.5 py-0 text-[10px]">
                    <CheckCircle2 className="h-3 w-3" aria-hidden /> 100% verif.
                  </Badge>
                ) : tasaVerificado > 0 ? (
                  <Badge tone="warning" className="gap-1 px-1.5 py-0 text-[10px]">
                    {pct(tasaVerificado)} verif.
                  </Badge>
                ) : (
                  <Badge tone="neutral" className="gap-1 px-1.5 py-0 text-[10px]">
                    <ShieldAlert className="h-3 w-3 text-muted" aria-hidden /> Sin verificar
                  </Badge>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
