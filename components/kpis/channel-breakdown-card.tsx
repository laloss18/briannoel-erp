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
import { formatNumber, formatPercentage, formatVes } from "@/lib/utils/format";
import { useCurrencyRef } from "@/lib/hooks/use-currency-ref";
import { PAYMENT_METHOD_LABELS } from "@/lib/utils/labels";
import type { Payment, PaymentMethod } from "@/types";

interface ChannelData {
  metodo: PaymentMethod;
  label: string;
  totalUsd: number;
  totalOriginal: number;
  monedaOriginal: "USD" | "VES" | "EUR";
  count: number;
  verificadosCount: number;
  pctDelTotal: number;
  color: string;
}

const CHANNEL_COLORS: Record<PaymentMethod, string> = {
  efectivo_usd: "bg-success",
  pago_movil: "bg-primary",
  transferencia: "bg-primary",
  efectivo_bs: "bg-warning",
  zelle: "bg-info",
  binance: "bg-warning",
  saldo_a_favor: "bg-primary",
  efectivo_eur: "bg-info",
  transferencia_eur: "bg-success",
};

function renderMethodIcon(method: PaymentMethod) {
  switch (method) {
    case "efectivo_usd":
      return <Banknote className="h-4 w-4 text-success" aria-hidden />;
    case "efectivo_eur":
      return <Banknote className="h-4 w-4 text-info" aria-hidden />;
    case "pago_movil":
      return <Smartphone className="h-4 w-4 text-primary" aria-hidden />;
    case "transferencia":
      return <CreditCard className="h-4 w-4 text-primary" aria-hidden />;
    case "transferencia_eur":
      return <CreditCard className="h-4 w-4 text-info" aria-hidden />;
    case "efectivo_bs":
      return <Coins className="h-4 w-4 text-warning" aria-hidden />;
    case "zelle":
      return <Wallet className="h-4 w-4 text-info" aria-hidden />;
    case "binance":
      return <QrCode className="h-4 w-4 text-warning" aria-hidden />;
    default:
      return <Coins className="h-4 w-4 text-muted" aria-hidden />;
  }
}

export interface ChannelBreakdownCardProps {
  payments?: Payment[];
  cobros?: Payment[];
  className?: string;
}

export type DesgloseCanalesCardProps = ChannelBreakdownCardProps;

const EMPTY_PAYMENTS: Payment[] = [];

export function ChannelBreakdownCard({
  payments: paymentsProp,
  cobros: cobrosProp,
  className,
}: ChannelBreakdownCardProps) {
  const payments = paymentsProp ?? cobrosProp ?? EMPTY_PAYMENTS;
  const { formatRef, currencyRef } = useCurrencyRef();
  const { channels, totalCollectedUsd, totalCollectedBs, totalTransactions } = useMemo(() => {
    const active = payments.filter((c) => c.deleted_at === null);
    const totalUsd = active.reduce((acc, c) => acc + c.monto_usd, 0);

    const byMethod = new Map<
      PaymentMethod,
      { totalUsd: number; totalOriginal: number; count: number; verified: number }
    >();

    let sumBs = 0;
    for (const c of active) {
      const prev = byMethod.get(c.metodo_pago) ?? {
        totalUsd: 0,
        totalOriginal: 0,
        count: 0,
        verified: 0,
      };
      prev.totalUsd += c.monto_usd;
      prev.totalOriginal += c.monto;
      prev.count += 1;
      if (c.verificado) prev.verified += 1;
      byMethod.set(c.metodo_pago, prev);

      if (
        c.moneda === "VES" ||
        c.metodo_pago === "pago_movil" ||
        c.metodo_pago === "transferencia" ||
        c.metodo_pago === "efectivo_bs"
      ) {
        sumBs += c.monto;
      }
    }

    const items: ChannelData[] = [];
    for (const [method, data] of byMethod.entries()) {
      if (data.count === 0) continue;
      const isVes =
        method === "pago_movil" || method === "transferencia" || method === "efectivo_bs";
      items.push({
        metodo: method,
        label: PAYMENT_METHOD_LABELS[method] || method,
        totalUsd: data.totalUsd,
        totalOriginal: data.totalOriginal,
        monedaOriginal: isVes ? "VES" : "USD",
        count: data.count,
        verificadosCount: data.verified,
        pctDelTotal: totalUsd > 0 ? (data.totalUsd / totalUsd) * 100 : 0,
        color: CHANNEL_COLORS[method] || "bg-muted",
      });
    }

    items.sort((a, b) => b.totalUsd - a.totalUsd);

    return {
      channels: items,
      totalCollectedUsd: totalUsd,
      totalCollectedBs: sumBs,
      totalTransactions: active.length,
    };
  }, [payments]);

  if (channels.length === 0) {
    return (
      <Card className={`p-4 ${className ?? ""}`}>
        <h3 className="text-sm sm:text-base font-semibold text-foreground">
          Cobros por método de pago
        </h3>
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
          <h3 className="text-sm sm:text-base font-semibold text-foreground">
            Cobros por método de pago
          </h3>
          <p className="text-xs text-muted tabular-nums">
            Distribución del dinero cobrado por vía de pago ({formatNumber(totalTransactions)} cobros)
          </p>
        </div>
        <div className="flex flex-wrap items-baseline gap-3 self-start sm:self-auto">
          <div className="flex items-baseline gap-1.5">
            <span className="text-xs font-medium text-muted">Total {currencyRef}:</span>
            <span className="text-base sm:text-lg font-bold font-mono tabular-nums text-foreground">
              {formatRef(totalCollectedUsd)}
            </span>
          </div>
          {totalCollectedBs > 0 && (
            <div className="flex items-baseline gap-1.5 border-l border-border/60 pl-3">
              <span className="text-xs font-medium text-muted">Total en Bs:</span>
              <span className="text-base sm:text-lg font-bold font-mono tabular-nums text-primary">
                {formatVes(totalCollectedBs)}
              </span>
            </div>
          )}
        </div>
      </div>

      <div className="flex h-3 w-full overflow-hidden rounded-full bg-surface-muted">
        {channels.map((c) => (
          <div
            key={c.metodo}
            className={`h-full ${c.color} transition-all duration-300`}
            style={{ width: `${Math.max(c.pctDelTotal, 1)}%` }}
            title={`${c.label}: ${c.monedaOriginal === "VES" ? formatVes(c.totalOriginal) : formatRef(c.totalUsd)} (${formatPercentage(c.pctDelTotal)})`}
          />
        ))}
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {channels.map((c) => {
          const verifiedRate = c.count > 0 ? (c.verificadosCount / c.count) * 100 : 0;
          return (
            <div
              key={c.metodo}
              className="flex flex-col justify-between rounded-xl border border-border/70 bg-surface p-3 transition-colors hover:bg-surface-muted/30"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-surface-muted">
                    {renderMethodIcon(c.metodo)}
                  </div>
                  <span className="text-sm font-semibold text-foreground">{c.label}</span>
                </div>
                <span className="text-xs font-bold font-mono tabular-nums text-muted">{formatPercentage(c.pctDelTotal)}</span>
              </div>

              <div className="mt-3 flex flex-col gap-0.5">
                <div className="flex items-baseline justify-between gap-2">
                  {c.monedaOriginal === "VES" ? (
                    <span className="text-base font-bold font-mono tabular-nums text-foreground">
                      {formatVes(c.totalOriginal)}
                    </span>
                  ) : (
                    <span className="text-base font-bold font-mono tabular-nums text-foreground">
                      {formatRef(c.totalUsd)}
                    </span>
                  )}
                  <span className="text-xs font-mono tabular-nums text-muted">
                    {formatNumber(c.count)} {c.count === 1 ? "cobro" : "cobros"}
                  </span>
                </div>
                {c.monedaOriginal === "VES" ? (
                  <span className="text-xs font-medium font-mono tabular-nums text-muted">
                    Ref. {currencyRef}: {formatRef(c.totalUsd)}
                  </span>
                ) : null}
              </div>

              <div className="mt-2.5 flex items-center justify-between border-t border-border/50 pt-2 text-xs">
                <span className="text-muted">Verificación</span>
                {verifiedRate >= 100 ? (
                  <Badge tone="success" className="gap-1 px-1.5 py-0 text-xs">
                    <CheckCircle2 className="h-3 w-3" aria-hidden /> 100% verif.
                  </Badge>
                ) : verifiedRate > 0 ? (
                  <Badge tone="warning" className="gap-1 px-1.5 py-0 text-xs">
                    {formatPercentage(verifiedRate)} verif.
                  </Badge>
                ) : (
                  <Badge tone="neutral" className="gap-1 px-1.5 py-0 text-xs">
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

export const DesgloseCanalesCard = ChannelBreakdownCard;
