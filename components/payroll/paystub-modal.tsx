"use client";

import { useState } from "react";
import { ArrowLeft, Check, Copy, MessageCircle, Printer, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { BrandIcon } from "@/components/ui/brand-icon";
import { Button } from "@/components/ui/button";
import { HeroAmountDisplay } from "@/components/ui/hero-amount-display";
import { SheetDrawer } from "@/components/ui/sheet-drawer";
import { generateDigitalPayStubText } from "@/lib/domain/payroll";
import { useCurrencyRef } from "@/lib/hooks/use-currency-ref";
import { formatVes } from "@/lib/utils/format";
import type { PayrollDetail, PayrollPeriod } from "@/types";

interface PaystubModalProps {
  open: boolean;
  onClose: () => void;
  onBack?: () => void;
  period: PayrollPeriod;
  detail: PayrollDetail;
  collaboratorName: string;
}

export function PaystubModal({
  open,
  onClose,
  onBack,
  period,
  detail,
  collaboratorName,
}: PaystubModalProps) {
  const { currencyRef, formatRef } = useCurrencyRef();
  const [copied, setCopied] = useState(false);

  const subtotalDevengado =
    detail.salario_base_usd +
    detail.comisiones_ventas_usd +
    detail.comisiones_cobranza_usd +
    detail.bonos_usd;

  const totalDeducciones = detail.adelantos_usd + detail.deducciones_usd;
  const payStubText = generateDigitalPayStubText(period, detail, collaboratorName);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(payStubText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback
    }
  }

  function handleWhatsAppShare() {
    const encoded = encodeURIComponent(payStubText);
    window.open(`https://wa.me/?text=${encoded}`, "_blank");
  }

  function handlePrint() {
    window.print();
  }

  return (
    <SheetDrawer
      open={open}
      onClose={onClose}
      title="Recibo de Pago"
      className="max-w-md"
      headerExtra={
        onBack ? (
          <Button
            type="button"
            variant="ghost"
            size="compact"
            onClick={onBack}
            className="min-h-[44px] px-2.5 text-xs text-primary gap-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden />
            <span>{period.codigo}</span>
          </Button>
        ) : undefined
      }
    >
      <div className="flex flex-col gap-3.5 p-4 sm:p-5">
        {/* Voucher Container */}
        <div className="bg-surface-hover border border-border/90 rounded-2xl p-4 flex flex-col gap-3 shadow-xs">
          {/* Header */}
          <div className="flex items-start justify-between border-b border-border/80 pb-3">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <BrandIcon size="xs" printMonochrome className="h-5 w-5" />
                <p className="text-xs font-bold uppercase tracking-wider text-primary-dark/80">
                  Briannoel ERP
                </p>
              </div>
              <h3 className="text-base font-bold text-foreground mt-0.5 truncate">
                {collaboratorName}
              </h3>
              <p className="text-xs text-muted capitalize">
                Rol: <strong className="text-foreground">{detail.rol}</strong>
              </p>
            </div>
            <div className="text-right shrink-0">
              <Badge
                tone={detail.estado === "pagado" ? "success" : "warning"}
                size="sm"
                className="uppercase tracking-wider"
              >
                {detail.estado === "pagado" ? "Pagado" : "Pendiente"}
              </Badge>
              <p className="text-xs font-mono tabular-nums text-muted mt-1">{period.codigo}</p>
            </div>
          </div>

          {/* Hero Net Liquidation Total */}
          <div className="rounded-xl border border-border bg-surface px-3 py-2">
            <p className="text-center text-xs font-bold uppercase tracking-wider text-muted">
              Neto a Cobrar
            </p>
            <HeroAmountDisplay
              size="compact"
              currencySymbol={currencyRef === "EUR" ? "€" : "$"}
              amount={formatRef(detail.neto_pagar_usd).replace(/^[$€]/, "")}
              subtitle={
                detail.neto_pagar_ves != null && detail.neto_pagar_ves > 0 ? (
                  <span className="font-mono tabular-nums">
                    {formatVes(detail.neto_pagar_ves)} (@ Bs {detail.tasa_pago.toFixed(2)})
                  </span>
                ) : (
                  <span className="font-mono tabular-nums">
                    {period.fecha_inicio} al {period.fecha_fin} ({period.tipo_periodo})
                  </span>
                )
              }
            />
          </div>

          {/* Percepciones / Earnings */}
          <div className="flex flex-col gap-1.5 pt-1">
            <p className="text-xs font-bold uppercase tracking-wider text-muted">
              Ingresos e Incentivos
            </p>
            <div className="flex justify-between text-xs text-muted">
              <span>Salario Base</span>
              <span className="font-medium font-mono tabular-nums text-foreground">
                {formatRef(detail.salario_base_usd)}
              </span>
            </div>
            {detail.desglose_incentivos && detail.desglose_incentivos.length > 0 ? (
              detail.desglose_incentivos.map((item) => (
                <div key={item.key} className="flex justify-between text-xs text-muted gap-2">
                  <span className="truncate">
                    {item.label}
                    {item.count != null ? ` (${item.count})` : ""}
                  </span>
                  <span className="font-medium font-mono tabular-nums text-success shrink-0">
                    +{formatRef(item.amount_usd)}
                  </span>
                </div>
              ))
            ) : (
              <>
                {detail.comisiones_ventas_usd > 0 && (
                  <div className="flex justify-between text-xs text-muted">
                    <span>Comisión de Ventas</span>
                    <span className="font-medium font-mono tabular-nums text-success">
                      +{formatRef(detail.comisiones_ventas_usd)}
                    </span>
                  </div>
                )}
                {detail.comisiones_cobranza_usd > 0 && (
                  <div className="flex justify-between text-xs text-muted">
                    <span>Comisión de Cobranza</span>
                    <span className="font-medium font-mono tabular-nums text-success">
                      +{formatRef(detail.comisiones_cobranza_usd)}
                    </span>
                  </div>
                )}
              </>
            )}
            {detail.bonos_usd > 0 && (
              <div className="flex justify-between text-xs text-muted">
                <span>Bonos</span>
                <span className="font-medium font-mono tabular-nums text-primary">
                  +{formatRef(detail.bonos_usd)}
                </span>
              </div>
            )}
            <div className="flex justify-between text-xs font-semibold text-foreground pt-1 border-t border-border/60">
              <span>Total Ingresos</span>
              <span className="font-mono tabular-nums">{formatRef(subtotalDevengado)}</span>
            </div>
          </div>

          {/* Deducciones / Deductions */}
          {totalDeducciones > 0 && (
            <div className="flex flex-col gap-1.5 pt-2 border-t border-dashed border-border">
              <p className="text-xs font-bold uppercase tracking-wider text-muted">
                Descuentos y Anticipos
              </p>
              {detail.adelantos_usd > 0 && (
                <div className="flex justify-between text-xs text-muted">
                  <span>Anticipos descontados</span>
                  <span className="font-medium font-mono tabular-nums text-danger">
                    -{formatRef(detail.adelantos_usd)}
                  </span>
                </div>
              )}
              {detail.deducciones_usd > 0 && (
                <div className="flex justify-between text-xs text-muted">
                  <span>Otras deducciones</span>
                  <span className="font-medium font-mono tabular-nums text-danger">
                    -{formatRef(detail.deducciones_usd)}
                  </span>
                </div>
              )}
            </div>
          )}

          <div className="flex items-center gap-1.5 text-xs text-muted justify-center pt-1">
            <ShieldCheck className="w-3.5 h-3.5 text-primary" aria-hidden />
            <span>Comprobante verificado</span>
          </div>
        </div>

        {/* Share & Actions Buttons */}
        <div className="flex flex-col gap-2 pt-1">
          <Button
            type="button"
            variant="success"
            onClick={handleWhatsAppShare}
            className="w-full min-h-[44px] h-11 text-success-foreground font-semibold text-xs rounded-xl shadow-xs flex items-center justify-center gap-2"
          >
            <MessageCircle className="w-4 h-4" aria-hidden />
            Compartir por WhatsApp
          </Button>

          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={handleCopy}
              className="min-h-[44px] text-xs font-medium rounded-xl border-border text-muted hover:bg-surface-hover flex items-center justify-center gap-1.5"
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4 text-success" aria-hidden />
                  <span>¡Copiado!</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" aria-hidden />
                  <span>Copiar Texto</span>
                </>
              )}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={handlePrint}
              className="min-h-[44px] text-xs font-medium rounded-xl border-border text-muted hover:bg-surface-hover flex items-center justify-center gap-1.5"
            >
              <Printer className="w-4 h-4" aria-hidden />
              <span>Imprimir</span>
            </Button>
          </div>

          <Button type="button" variant="secondary" size="md" fullWidth onClick={onClose}>
            Cerrar
          </Button>
        </div>
      </div>
    </SheetDrawer>
  );
}
