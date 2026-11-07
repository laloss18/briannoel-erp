"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { ComboboxCreatable } from "@/components/ui/combobox-creatable";
import { formatUsd, formatVes } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";
import type { CashAccount, Currency, Supplier } from "@/types";
import type { CreatePayableInput } from "@/lib/data/provider";

export interface PayableModalProps {
  open: boolean;
  onClose: () => void;
  suppliers: Supplier[];
  currentExchangeRate: number;
  currentUserId: string;
  accounts?: CashAccount[];
  onSubmit: (input: CreatePayableInput) => Promise<void>;
  onOpenNewSupplier?: () => void;
  onCreateSupplier?: (nombre: string) => Promise<string | void> | string | void;
}

export function PayableModal({
  open,
  onClose,
  suppliers,
  currentExchangeRate,
  currentUserId,
  accounts = [],
  onSubmit,
  onOpenNewSupplier,
  onCreateSupplier,
}: PayableModalProps) {
  const [proveedorId, setProveedorId] = useState(suppliers[0]?.id ?? "");
  const [condicionPago, setCondicionPago] = useState<"credito" | "contado">("credito");
  const [cajaCuentaId, setCajaCuentaId] = useState<string>(accounts[0]?.id ?? "");
  const [numeroFactura, setNumeroFactura] = useState("");
  const [concepto, setConcepto] = useState("");
  const [monto, setMonto] = useState("");
  const [moneda, setMoneda] = useState<Currency>("USD");
  const [fechaVencimiento, setFechaVencimiento] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 15);
    return d.toISOString().slice(0, 10);
  });
  const [notas, setNotas] = useState("");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const rate = currentExchangeRate > 0 ? currentExchangeRate : 1;
  const parsedMonto = parseFloat(monto.replace(/,/g, ".")) || 0;
  const approxEquivalent =
    moneda === "USD" ? parsedMonto * rate : parsedMonto / rate;

  const supplierOptions = suppliers.map((s) => ({
    value: s.id,
    label: s.nombre,
    sublabel: s.rif ? `RIF: ${s.rif}` : undefined,
  }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!proveedorId) {
      setError("Selecciona o crea un proveedor.");
      return;
    }
    if (!concepto.trim()) {
      setError("Indica el concepto o descripción de la compra/deuda.");
      return;
    }
    if (parsedMonto <= 0) {
      setError("El monto de la factura debe ser mayor a cero.");
      return;
    }
    if (condicionPago === "contado" && accounts.length > 0 && !cajaCuentaId) {
      setError("Selecciona la cuenta de caja o banco para pagar la factura.");
      return;
    }

    try {
      setIsSubmitting(true);
      setError(null);
      await onSubmit({
        proveedor_id: proveedorId,
        numero_factura: numeroFactura.trim() || undefined,
        concepto: concepto.trim(),
        monto_total: parsedMonto,
        moneda,
        tasa_aplicada: rate,
        fecha_vencimiento: condicionPago === "contado" ? new Date().toISOString().slice(0, 10) : fechaVencimiento,
        registrado_por: currentUserId,
        notas: notas.trim() || undefined,
        condicion_pago: condicionPago,
        caja_cuenta_id: condicionPago === "contado" ? cajaCuentaId || undefined : undefined,
      });
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Error al registrar la factura.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Registrar Factura / Cuenta por Pagar">
      <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
        {error && (
          <div className="rounded-xl border border-danger/30 bg-danger/10 p-2.5 text-xs font-semibold text-danger">
            {error}
          </div>
        )}

        {/* Proveedor Combobox with search & inline creation */}
        <div>
          <div className="flex items-center justify-between mb-1">
            <label htmlFor="pay-proveedor" className="block text-[11px] font-bold uppercase tracking-wider text-muted">
              Proveedor *
            </label>
            {onOpenNewSupplier && (
              <button
                type="button"
                onClick={onOpenNewSupplier}
                className="text-[11px] font-bold text-primary hover:underline cursor-pointer flex items-center gap-1"
              >
                <Plus className="h-3 w-3" aria-hidden />
                <span>Formulario completo</span>
              </button>
            )}
          </div>
          <ComboboxCreatable
            id="pay-proveedor"
            options={supplierOptions}
            value={proveedorId}
            onChange={setProveedorId}
            onCreate={onCreateSupplier}
            placeholder="Buscar o escribir nombre de proveedor..."
            createLabel="Crear proveedor"
            emptyText="No se encontraron proveedores"
            required
          />
        </div>

        {/* Condición de Pago: Crédito vs Contado */}
        <div>
          <label className="block text-[11px] font-bold uppercase tracking-wider text-muted mb-1">
            Condición de Pago *
          </label>
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-surface-muted/60 border border-border/70">
            <button
              type="button"
              onClick={() => setCondicionPago("credito")}
              className={cn(
                "py-1.5 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer text-center",
                condicionPago === "credito"
                  ? "bg-primary text-primary-foreground shadow-2xs"
                  : "text-muted hover:text-foreground",
              )}
            >
              A Crédito (Por Pagar)
            </button>
            <button
              type="button"
              onClick={() => setCondicionPago("contado")}
              className={cn(
                "py-1.5 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer text-center",
                condicionPago === "contado"
                  ? "bg-primary text-primary-foreground shadow-2xs"
                  : "text-muted hover:text-foreground",
              )}
            >
              Al Contado (Pagada)
            </button>
          </div>
        </div>

        {/* N° Factura y (Vencimiento O Caja Pagadora) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <label htmlFor="pay-factura" className="block text-[11px] font-bold uppercase tracking-wider text-muted mb-1">
              N° Factura / Control
            </label>
            <input
              id="pay-factura"
              type="text"
              value={numeroFactura}
              onChange={(e) => setNumeroFactura(e.target.value)}
              placeholder="FAC-0001"
              className="w-full rounded-xl border border-border/80 bg-surface px-3 py-2 text-xs font-semibold text-foreground placeholder:text-muted/60 focus:border-primary focus:outline-none"
            />
          </div>

          {condicionPago === "credito" ? (
            <div>
              <label htmlFor="pay-vencimiento" className="block text-[11px] font-bold uppercase tracking-wider text-muted mb-1">
                Fecha de Vencimiento *
              </label>
              <input
                id="pay-vencimiento"
                type="date"
                required
                value={fechaVencimiento}
                onChange={(e) => setFechaVencimiento(e.target.value)}
                className="w-full rounded-xl border border-border/80 bg-surface px-3 py-2 text-xs font-semibold text-foreground focus:border-primary focus:outline-none"
              />
            </div>
          ) : (
            <div>
              <label htmlFor="pay-cuenta" className="block text-[11px] font-bold uppercase tracking-wider text-muted mb-1">
                Cuenta Pagadora *
              </label>
              <select
                id="pay-cuenta"
                required
                value={cajaCuentaId}
                onChange={(e) => setCajaCuentaId(e.target.value)}
                className="w-full rounded-xl border border-border/80 bg-surface px-3 py-2 text-xs font-semibold text-foreground focus:border-primary focus:outline-none"
              >
                {accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.nombre} ({acc.moneda === "USD" ? formatUsd(acc.saldo_actual_usd) : formatVes(acc.saldo_actual_ves)})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Concepto */}
        <div>
          <label htmlFor="pay-concepto" className="block text-[11px] font-bold uppercase tracking-wider text-muted mb-1">
            Concepto de la Compra / Deuda *
          </label>
          <input
            id="pay-concepto"
            type="text"
            required
            value={concepto}
            onChange={(e) => setConcepto(e.target.value)}
            placeholder="Materia prima, flete, repuestos..."
            className="w-full rounded-xl border border-border/80 bg-surface px-3 py-2 text-xs font-semibold text-foreground placeholder:text-muted/60 focus:border-primary focus:outline-none"
          />
        </div>

        {/* Monto y Moneda */}
        <div className="flex gap-2">
          <div className="flex-1">
            <label htmlFor="pay-monto" className="block text-[11px] font-bold uppercase tracking-wider text-muted mb-1">
              Monto Total Facturado *
            </label>
            <input
              id="pay-monto"
              type="text"
              inputMode="decimal"
              required
              value={monto}
              onChange={(e) => setMonto(e.target.value)}
              placeholder="0.00"
              className="w-full rounded-xl border border-border/80 bg-surface px-3 py-2 text-xs font-bold text-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>

          <div className="w-28">
            <label htmlFor="pay-moneda" className="block text-[11px] font-bold uppercase tracking-wider text-muted mb-1">
              Moneda
            </label>
            <select
              id="pay-moneda"
              value={moneda}
              onChange={(e) => setMoneda(e.target.value as Currency)}
              className="w-full rounded-xl border border-border/80 bg-surface px-3 py-2 text-xs font-semibold text-foreground focus:border-primary focus:outline-none"
            >
              <option value="USD">USD ($)</option>
              <option value="VES">VES (Bs.)</option>
            </select>
          </div>
        </div>

        {parsedMonto > 0 && (
          <span className="text-[10px] text-muted block -mt-1">
            ≈ {moneda === "USD" ? formatVes(approxEquivalent) : formatUsd(approxEquivalent)} · Tasa: {formatVes(rate)}
          </span>
        )}

        {/* Notas */}
        <div>
          <label htmlFor="pay-notas" className="block text-[11px] font-bold uppercase tracking-wider text-muted mb-1">
            Observaciones o Condiciones
          </label>
          <textarea
            id="pay-notas"
            rows={2}
            value={notas}
            onChange={(e) => setNotas(e.target.value)}
            placeholder="Condiciones o notas adicionales (opcional)"
            className="w-full rounded-xl border border-border/80 bg-surface px-3 py-1.5 text-xs font-semibold text-foreground placeholder:text-muted/60 focus:border-primary focus:outline-none"
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-border/60">
          <Button type="button" variant="secondary" size="sm" onClick={onClose} disabled={isSubmitting}>
            Cancelar
          </Button>
          <Button type="submit" variant="primary" size="sm" disabled={isSubmitting} className="gap-1.5">
            <Plus className="h-4 w-4" aria-hidden />
            <span>
              {isSubmitting
                ? "Guardando..."
                : condicionPago === "contado"
                  ? "Registrar y Pagar"
                  : "Registrar Deuda"}
            </span>
          </Button>
        </div>
      </form>
    </Modal>
  );
}
