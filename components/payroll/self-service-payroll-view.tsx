"use client";

import { Calendar, ChevronRight, FileText, HandCoins, Wallet } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useCurrencyRef } from "@/lib/hooks/use-currency-ref";
import { formatVes } from "@/lib/utils/format";
import type { PayrollDetail, PayrollPeriod } from "@/types";

export interface SelfServicePayrollViewProps {
  collaboratorName: string;
  periods: PayrollPeriod[];
  myDetailsByPeriod: Map<string, PayrollDetail>;
  exchangeRate: number;
  onOpenPaystub: (period: PayrollPeriod, detail: PayrollDetail) => void;
  onRequestAdvance: () => void;
}

const PERIOD_STATUS_LABEL = {
  borrador: "En cálculo",
  aprobada: "Por pagar",
  pagada: "Pagado",
  anulada: "Anulado",
} as const;

export function SelfServicePayrollView({
  collaboratorName,
  periods,
  myDetailsByPeriod,
  exchangeRate,
  onOpenPaystub,
  onRequestAdvance,
}: SelfServicePayrollViewProps) {
  const { formatRef } = useCurrencyRef();
  const myPeriods = periods.filter((p) => myDetailsByPeriod.has(p.id));
  const latestPeriod = myPeriods[0] ?? null;
  const latestDetail = latestPeriod ? myDetailsByPeriod.get(latestPeriod.id) ?? null : null;
  const pastPeriods = latestPeriod ? myPeriods.slice(1) : [];

  const safeRate = exchangeRate > 0 ? exchangeRate : 40;
  const latestNetUsd = latestDetail?.neto_pagar_usd ?? 0;
  const latestNetVes =
    latestDetail?.neto_pagar_ves && latestDetail.neto_pagar_ves > 0
      ? latestDetail.neto_pagar_ves
      : latestNetUsd * safeRate;
  const latestComm =
    (latestDetail?.comisiones_ventas_usd ?? 0) +
    (latestDetail?.comisiones_cobranza_usd ?? 0);

  return (
    <div className="flex flex-col gap-4">
      {latestPeriod && latestDetail ? (
        <Card className="p-4 sm:p-5 bg-surface border border-border/80 shadow-card rounded-2xl flex flex-col gap-3.5">
          <div className="flex items-start justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-primary-soft text-primary flex items-center justify-center shrink-0">
                <Wallet className="w-5 h-5" aria-hidden />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-wider text-muted truncate">
                  Mi Último Recibo · {latestPeriod.codigo}
                </p>
                <p className="text-xs text-muted font-medium flex items-center gap-1.5 mt-0.5 whitespace-nowrap">
                  <Calendar className="w-3 h-3 shrink-0" aria-hidden />
                  <span className="font-mono tabular-nums">
                    {latestPeriod.fecha_inicio} al {latestPeriod.fecha_fin}
                  </span>
                </p>
              </div>
            </div>
            <Badge
              tone={latestDetail.estado === "pagado" ? "success" : "warning"}
              size="sm"
              className="shrink-0"
            >
              {latestDetail.estado === "pagado" ? "Pagado" : "Pendiente"}
            </Badge>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-3 border-t border-border/50">
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                Mi neto a cobrar
              </p>
              <p className="mt-0.5 text-2xl font-extrabold tracking-tight text-foreground font-mono tabular-nums truncate">
                {formatRef(latestNetUsd)}
              </p>
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                Equivalente VES
              </p>
              <p className="mt-0.5 text-lg font-bold tracking-tight text-foreground font-mono tabular-nums truncate">
                {formatVes(latestNetVes)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-3 border-t border-border/50 text-xs">
            <div className="min-w-0">
              <p className="text-muted font-medium truncate">Base</p>
              <p className="mt-0.5 font-bold text-foreground font-mono tabular-nums">
                {formatRef(latestDetail.salario_base_usd)}
              </p>
            </div>
            <div className="min-w-0">
              <p className="text-muted font-medium truncate">Comisiones</p>
              <p className="mt-0.5 font-bold text-success font-mono tabular-nums">
                +{formatRef(latestComm)}
              </p>
            </div>
            <div className="min-w-0">
              <p className="text-muted font-medium truncate">Anticipos</p>
              <p className="mt-0.5 font-bold text-danger font-mono tabular-nums">
                {latestDetail.adelantos_usd > 0
                  ? `-${formatRef(latestDetail.adelantos_usd)}`
                  : formatRef(0)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-3 border-t border-border/50">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={onRequestAdvance}
              className="min-h-[44px] gap-1.5"
            >
              <HandCoins className="w-4 h-4 text-warning" aria-hidden />
              <span>Pedir anticipo</span>
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => onOpenPaystub(latestPeriod, latestDetail)}
              className="min-h-[44px] gap-1.5"
            >
              <FileText className="w-4 h-4" aria-hidden />
              <span>Ver recibo</span>
            </Button>
          </div>
        </Card>
      ) : (
        <Card className="p-6 bg-surface border border-border/80 rounded-2xl text-center flex flex-col items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-primary-soft text-primary flex items-center justify-center">
            <Wallet className="w-5 h-5" aria-hidden />
          </div>
          <div>
            <p className="text-sm font-bold text-foreground">
              Hola, {collaboratorName}
            </p>
            <p className="text-xs text-muted mt-1">
              Aún no tienes recibos generados en este ciclo. Puedes solicitar un anticipo si lo necesitas.
            </p>
          </div>
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={onRequestAdvance}
            className="min-h-[44px] px-4 gap-1.5"
          >
            <HandCoins className="w-4 h-4" aria-hidden />
            <span>Solicitar anticipo</span>
          </Button>
        </Card>
      )}

      {/* Past personal paystubs (never shows company-wide totals) */}
      <div className="flex flex-col gap-2.5">
        <h3 className="text-xs font-bold uppercase tracking-wider text-muted">
          Mis Recibos Anteriores
        </h3>

        {pastPeriods.length === 0 ? (
          <Card className="p-6 text-center text-xs text-muted rounded-2xl">
            No tienes recibos anteriores registrados.
          </Card>
        ) : (
          pastPeriods.map((period) => {
            const myDetail = myDetailsByPeriod.get(period.id);
            if (!myDetail) return null;

            return (
              <Card
                key={period.id}
                onClick={() => onOpenPaystub(period, myDetail)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onOpenPaystub(period, myDetail);
                  }
                }}
                className="p-4 bg-surface border border-border/80 rounded-2xl shadow-card hover:border-border-strong transition-colors cursor-pointer flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h4 className="text-sm font-bold text-foreground font-mono tabular-nums truncate">
                      {period.codigo}
                    </h4>
                    <Badge
                      tone={myDetail.estado === "pagado" ? "success" : "warning"}
                      size="sm"
                    >
                      {PERIOD_STATUS_LABEL[period.estado] ?? period.estado}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted font-mono tabular-nums mt-0.5 truncate">
                    {period.fecha_inicio} al {period.fecha_fin}
                  </p>
                </div>

                <div className="text-right shrink-0 flex items-center gap-2">
                  <div>
                    <p className="text-sm font-bold text-foreground font-mono tabular-nums">
                      {formatRef(myDetail.neto_pagar_usd)}
                    </p>
                    <p className="text-xs text-muted">Mi neto</p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-muted" aria-hidden />
                </div>
              </Card>
            );
          })
        )}
      </div>
    </div>
  );
}
