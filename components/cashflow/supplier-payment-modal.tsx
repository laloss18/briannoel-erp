"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { formatUsd, formatVes } from "@/lib/utils/format";
import type { AccountPayable, CashAccount, Currency, Supplier } from "@/types";
import type { PaySupplierInput } from "@/lib/data/provider";

export interface SupplierPaymentModalProps {
  open: boolean;
  onClose: () => void;
  payable: AccountPayable;
  suppliers: Supplier[];
  accounts: CashAccount[];
  currentExchangeRate: number;
  currentUserId: string;
  onSubmit: (input: PaySupplierInput) => Promise<void>;
}

export function SupplierPaymentModal({
  open,
  onClose,
  payable,
  suppliers,
  accounts,
  currentExchangeRate,
  currentUserId,
  onSubmit,
}: SupplierPaymentModalProps) {
  const supplier = suppliers.find((s) => s.id === payable.proveedor_id);

  const [cajaCuentaId, setCajaCuentaId] = useState(accounts[0]?.id ?? "");
  const [moneda, setMoneda] = useState<Currency>(payable.moneda);
  const [monto, setMonto] = useState(payable.saldo_pendiente_usd.toString());
  const [referencia, setReferencia] = useState("");
  const [notas, setNotas] = useState("");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const rate = currentExchangeRate > 0 ? currentExchangeRate : 1;
  const parsedMonto = parseFloat(monto.replace(/,/g, ".")) || 0;
  const montoUsd = moneda === "USD" ? parsedMonto : parsedMonto / rate;

  const handlePayFull = () => {
    if (moneda === "USD") {
      setMonto(payable.saldo_pendiente_usd.toFixed(2));
    } else {
      setMonto((payable.saldo_pendiente_usd * rate).toFixed(2));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cajaCuentaId) {
      setError("Selecciona una cuenta o caja para debitar el pago.");
      return;
    }
    if (parsedMonto <= 0) {
      setError("El monto a pagar debe ser mayor a cero.");
      return;
    }
    if (montoUsd > payable.saldo_pendiente_usd + 0.05) {
      setError(`El monto ingresado ($${montoUsd.toFixed(2)}) supera el saldo pendiente ($${payable.saldo_pendiente_usd.toFixed(2)}).`);
      return;
    }

    try {
      setIsSubmitting(true);
      setError(null);
      await onSubmit({
        cuenta_por_pagar_id: payable.id,
        caja_cuenta_id: cajaCuentaId,
        monto: parsedMonto,
        moneda,
        tasa_aplicada: rate,
        referencia: referencia.trim() || undefined,
        registrado_por: currentUserId,
        notas: notas.trim() || undefined,
      });
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Error al procesar el pago al proveedor.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Abonar a Cuenta por Pagar">
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {error && (
          <div className="rounded-xl border border-danger/30 bg-danger/10 p-3 text-xs font-semibold text-danger">
            {error}
          </div>
        )}

        {/* Resumen de la Factura y Deuda */}
        <div className="rounded-xl border border-border/80 bg-surface-muted/50 p-3.5 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-foreground">
              {supplier?.nombre ?? "Proveedor"}
            </span>
            {payable.numero_factura && (
              <span className="text-[11px] font-semibold text-muted">
                Fac: {payable.numero_factura}
              </span>
            )}
          </div>
          <p className="text-xs text-muted truncate">{payable.concepto}</p>

          <div className="flex items-center justify-between pt-2 border-t border-border/60">
            <div>
              <span className="text-[10px] uppercase font-bold text-muted block">
                Total Facturado
              </span>
              <span className="text-xs font-semibold text-foreground">
                {formatUsd(payable.monto_total_usd)}
              </span>
            </div>
            <div>
              <span className="text-[10px] uppercase font-bold text-muted block">
                Pagado a la fecha
              </span>
              <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                {formatUsd(payable.monto_pagado_usd)}
              </span>
            </div>
            <div className="text-right">
              <span className="text-[10px] uppercase font-bold text-amber-600 dark:text-amber-400 block">
                Saldo Pendiente
              </span>
              <span className="text-sm font-extrabold text-foreground">
                {formatUsd(payable.saldo_pendiente_usd)}
              </span>
            </div>
          </div>
        </div>

        {/* Caja de Origen */}
        <div>
          <label htmlFor="pgo-caja" className="block text-xs font-bold uppercase tracking-wider text-muted mb-1.5">
            Caja / Cuenta a Debitar *
          </label>
          <select
            id="pgo-caja"
            required
            value={cajaCuentaId}
            onChange={(e) => {
              setCajaCuentaId(e.target.value);
              const acc = accounts.find((a) => a.id === e.target.value);
              if (acc) setMoneda(acc.moneda);
            }}
            className="w-full rounded-xl border border-border/80 bg-surface px-3 py-2.5 text-sm font-semibold text-foreground focus:border-primary focus:outline-none"
          >
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.nombre} ({a.moneda}) — Saldo: {a.moneda === "USD" ? formatUsd(a.saldo_actual_usd) : formatVes(a.saldo_actual_ves)}
              </option>
            ))}
          </select>
        </div>

        {/* Monto del Abono */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label htmlFor="pgo-monto" className="block text-xs font-bold uppercase tracking-wider text-muted">
              Monto a Abonar *
            </label>
            <button
              type="button"
              onClick={handlePayFull}
              className="text-xs font-bold text-primary hover:underline cursor-pointer"
            >
              Abonar Totalidad ({formatUsd(payable.saldo_pendiente_usd)})
            </button>
          </div>
          <div className="flex gap-2">
            <div className="flex-1">
              <input
                id="pgo-monto"
                type="text"
                inputMode="decimal"
                required
                value={monto}
                onChange={(e) => setMonto(e.target.value)}
                placeholder="0.00"
                className="w-full rounded-xl border border-border/80 bg-surface px-3.5 py-2.5 text-sm font-bold text-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
            <div className="w-28">
              <select
                value={moneda}
                onChange={(e) => setMoneda(e.target.value as Currency)}
                className="w-full rounded-xl border border-border/80 bg-surface px-3 py-2.5 text-sm font-semibold text-foreground focus:border-primary focus:outline-none"
              >
                <option value="USD">USD ($)</option>
                <option value="VES">VES (Bs.)</option>
              </select>
            </div>
          </div>
          {parsedMonto > 0 && moneda === "VES" && (
            <span className="text-xs text-muted block mt-1">
              ≈ {formatUsd(montoUsd)} · Tasa: {formatVes(rate)}
            </span>
          )}
        </div>

        {/* Referencia */}
        <div>
          <label htmlFor="pgo-ref" className="block text-xs font-bold uppercase tracking-wider text-muted mb-1.5">
            Referencia Bancaria / N° Comprobante
          </label>
          <input
            id="pgo-ref"
            type="text"
            value={referencia}
            onChange={(e) => setReferencia(e.target.value)}
            placeholder="Ej. TRANSF-BANESCO-8921, ZELLE-CONF..."
            className="w-full rounded-xl border border-border/80 bg-surface px-3 py-2 text-xs font-semibold text-foreground focus:border-primary focus:outline-none"
          />
        </div>

        {/* Notas */}
        <div>
          <label htmlFor="pgo-notas" className="block text-xs font-bold uppercase tracking-wider text-muted mb-1.5">
            Observaciones (Opcional)
          </label>
          <input
            id="pgo-notas"
            type="text"
            value={notas}
            onChange={(e) => setNotas(e.target.value)}
            placeholder="Ej. Abono parcial acordado, entrega 2da parte..."
            className="w-full rounded-xl border border-border/80 bg-surface px-3 py-2 text-xs font-semibold text-foreground focus:border-primary focus:outline-none"
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-border/60">
          <Button type="button" variant="secondary" onClick={onClose} disabled={isSubmitting}>
            Cancelar
          </Button>
          <Button type="submit" variant="primary" disabled={isSubmitting} className="gap-1.5">
            <Check className="h-4 w-4" aria-hidden />
            {isSubmitting ? "Registrando Abono..." : "Confirmar Abono"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
