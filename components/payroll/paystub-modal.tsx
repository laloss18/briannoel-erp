"use client";

import { useState } from "react";
import { Check, Copy, MessageCircle, Printer, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { generateDigitalPayStubText } from "@/lib/domain/payroll";
import { formatUsd, formatVes } from "@/lib/utils/format";
import type { PayrollDetail, PayrollPeriod } from "@/types";

interface PaystubModalProps {
  open: boolean;
  onClose: () => void;
  period: PayrollPeriod;
  detail: PayrollDetail;
  collaboratorName: string;
}

export function PaystubModal({
  open,
  onClose,
  period,
  detail,
  collaboratorName,
}: PaystubModalProps) {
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
    <Modal open={open} onClose={onClose} title="Recibo Digital de Liquidación">
      <div className="flex flex-col gap-4">
        {/* Voucher Container */}
        <div className="bg-slate-50 border border-slate-200/90 rounded-2xl p-4 flex flex-col gap-3 shadow-xs">
          {/* Header */}
          <div className="flex items-start justify-between border-b border-slate-200/80 pb-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-blue-900/80">
                Briannoel ERP
              </p>
              <h3 className="text-sm font-bold text-slate-900 mt-0.5">{collaboratorName}</h3>
              <p className="text-[11px] text-slate-700 capitalize">
                Rol: <strong>{detail.rol}</strong>
              </p>
            </div>
            <div className="text-right">
              <span
                className={`text-[10px] font-semibold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                  detail.estado === "pagado"
                    ? "bg-emerald-100 text-emerald-800 border border-emerald-200"
                    : "bg-amber-100 text-amber-800 border border-amber-200"
                }`}
              >
                {detail.estado === "pagado" ? "Pagado" : "Pendiente"}
              </span>
              <p className="text-[10px] font-mono text-slate-700 mt-1">{period.codigo}</p>
            </div>
          </div>

          {/* Period dates */}
          <p className="text-[11px] text-slate-700">
            Período: <span className="font-semibold">{period.fecha_inicio}</span> al{" "}
            <span className="font-semibold">{period.fecha_fin}</span> ({period.tipo_periodo})
          </p>

          {/* Percepciones / Earnings */}
          <div className="flex flex-col gap-1.5 pt-1">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-700">
              Percepciones e Incentivos
            </p>
            <div className="flex justify-between text-xs text-slate-700">
              <span>Salario Base</span>
              <span className="font-medium text-slate-900">{formatUsd(detail.salario_base_usd)}</span>
            </div>
            {detail.comisiones_ventas_usd > 0 && (
              <div className="flex justify-between text-xs text-slate-700">
                <span>Comisión de Ventas</span>
                <span className="font-medium text-emerald-700">
                  +{formatUsd(detail.comisiones_ventas_usd)}
                </span>
              </div>
            )}
            {detail.comisiones_cobranza_usd > 0 && (
              <div className="flex justify-between text-xs text-slate-700">
                <span>Comisión de Cobranza (BPP)</span>
                <span className="font-medium text-emerald-700">
                  +{formatUsd(detail.comisiones_cobranza_usd)}
                </span>
              </div>
            )}
            {detail.bonos_usd > 0 && (
              <div className="flex justify-between text-xs text-slate-700">
                <span>Bonificaciones Especiales</span>
                <span className="font-medium text-purple-700">+{formatUsd(detail.bonos_usd)}</span>
              </div>
            )}
            <div className="flex justify-between text-xs font-semibold text-slate-800 pt-1 border-t border-slate-200/60">
              <span>Total Devengado</span>
              <span>{formatUsd(subtotalDevengado)}</span>
            </div>
          </div>

          {/* Deducciones / Deductions */}
          {totalDeducciones > 0 && (
            <div className="flex flex-col gap-1.5 pt-2 border-t border-dashed border-slate-200">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-700">
                Deducciones y Anticipos
              </p>
              {detail.adelantos_usd > 0 && (
                <div className="flex justify-between text-xs text-slate-700">
                  <span>Anticipo / Préstamo Descontado</span>
                  <span className="font-medium text-rose-700">
                    -{formatUsd(detail.adelantos_usd)}
                  </span>
                </div>
              )}
              {detail.deducciones_usd > 0 && (
                <div className="flex justify-between text-xs text-slate-700">
                  <span>Otras Retenciones</span>
                  <span className="font-medium text-rose-700">
                    -{formatUsd(detail.deducciones_usd)}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Net Liquidation Total */}
          <div className="mt-1 pt-3 border-t-2 border-slate-300 flex items-center justify-between bg-white p-3 rounded-xl border border-slate-200">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-blue-900/80">
                Neto a Cobrar
              </p>
              <h4 className="text-xl font-bold text-slate-900">
                {formatUsd(detail.neto_pagar_usd)}
              </h4>
            </div>
            {detail.neto_pagar_ves != null && detail.neto_pagar_ves > 0 && (
              <div className="text-right">
                <p className="text-[10px] text-slate-700">Equiv. Bolívares</p>
                <p className="text-xs font-bold text-slate-800">
                  {formatVes(detail.neto_pagar_ves)}
                </p>
                <p className="text-[9px] text-slate-700 font-mono">@ Bs {detail.tasa_pago.toFixed(2)}</p>
              </div>
            )}
          </div>

          <div className="flex items-center gap-1.5 text-[10px] text-slate-700 justify-center">
            <ShieldCheck className="w-3.5 h-3.5 text-blue-600" />
            <span>Liquidación validada con server-authority</span>
          </div>
        </div>

        {/* Share & Actions Buttons */}
        <div className="flex flex-col gap-2 pt-1">
          <Button
            type="button"
            onClick={handleWhatsAppShare}
            className="w-full h-11 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs rounded-xl shadow-xs flex items-center justify-center gap-2"
          >
            <MessageCircle className="w-4 h-4" />
            Compartir Comprobante por WhatsApp
          </Button>

          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={handleCopy}
              className="h-10 text-xs font-medium rounded-xl border-slate-200 text-slate-700 hover:bg-slate-50 flex items-center justify-center gap-1.5"
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4 text-emerald-600" />
                  <span>¡Copiado!</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  <span>Copiar Texto</span>
                </>
              )}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={handlePrint}
              className="h-10 text-xs font-medium rounded-xl border-slate-200 text-slate-700 hover:bg-slate-50 flex items-center justify-center gap-1.5"
            >
              <Printer className="w-4 h-4" />
              <span>Imprimir</span>
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
