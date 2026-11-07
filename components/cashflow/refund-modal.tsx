"use client";

import { useState } from "react";
import { ArrowDownLeft, ArrowUpRight, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { formatUsd, formatVes } from "@/lib/utils/format";
import type { CashAccount, CashFlowMovement, Cliente, Currency, Pedido } from "@/types";
import type { RefundCustomerInput, RefundExpenseInput } from "@/lib/data/provider";

export interface RefundModalProps {
  open: boolean;
  onClose: () => void;
  accounts: CashAccount[];
  recentExpenses: CashFlowMovement[];
  clients: Cliente[];
  recentOrders: Pedido[];
  currentExchangeRate: number;
  currentUserId: string;
  onRefundCustomer: (input: RefundCustomerInput) => Promise<void>;
  onRefundExpense: (input: RefundExpenseInput) => Promise<void>;
}

export function RefundModal({
  open,
  onClose,
  accounts,
  recentExpenses,
  clients,
  recentOrders,
  currentExchangeRate,
  currentUserId,
  onRefundCustomer,
  onRefundExpense,
}: RefundModalProps) {
  const [refundType, setRefundType] = useState<"cliente" | "gasto">("cliente");
  const [cajaCuentaId, setCajaCuentaId] = useState(accounts[0]?.id ?? "");
  const [monto, setMonto] = useState("");
  const [moneda, setMoneda] = useState<Currency>("USD");
  const [motivo, setMotivo] = useState("");
  const [referencia, setReferencia] = useState("");

  // Customer specific
  const [selectedClienteId, setSelectedClienteId] = useState("");
  const [selectedPedidoId, setSelectedPedidoId] = useState("");

  // Expense specific
  const [selectedGastoId, setSelectedGastoId] = useState("");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const rate = currentExchangeRate > 0 ? currentExchangeRate : 1;
  const parsedMonto = parseFloat(monto.replace(/,/g, ".")) || 0;
  const approxEquivalent =
    moneda === "USD" ? parsedMonto * rate : parsedMonto / rate;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cajaCuentaId) {
      setError("Selecciona una cuenta o caja.");
      return;
    }
    if (parsedMonto <= 0) {
      setError("El monto a reembolsar debe ser mayor a cero.");
      return;
    }
    if (!motivo.trim()) {
      setError("Por favor describe el motivo o justificación del reembolso.");
      return;
    }

    try {
      setIsSubmitting(true);
      setError(null);

      if (refundType === "cliente") {
        await onRefundCustomer({
          cliente_id: selectedClienteId || null,
          pedido_id: selectedPedidoId || null,
          caja_cuenta_id: cajaCuentaId,
          monto: parsedMonto,
          moneda,
          tasa_aplicada: rate,
          motivo: motivo.trim(),
          referencia: referencia.trim() || undefined,
          registrado_por: currentUserId,
        });
      } else {
        await onRefundExpense({
          gasto_original_id: selectedGastoId || null,
          caja_cuenta_id: cajaCuentaId,
          monto: parsedMonto,
          moneda,
          tasa_aplicada: rate,
          motivo: motivo.trim(),
          referencia: referencia.trim() || undefined,
          registrado_por: currentUserId,
        });
      }

      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Error al procesar el reembolso.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Reembolsos y Devoluciones" className="max-w-md">
      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        {error && (
          <div className="rounded-xl border border-danger/30 bg-danger/10 p-2.5 text-xs font-semibold text-danger">
            {error}
          </div>
        )}

        {/* Selector de Tipo de Reembolso: Segmented Control compacto */}
        <div>
          <label className="block text-[11px] font-bold uppercase tracking-wider text-muted mb-1">
            Tipo de Operación *
          </label>
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-surface-muted/60 border border-border/80">
            <button
              type="button"
              onClick={() => {
                setRefundType("cliente");
                setMoneda("USD");
              }}
              className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                refundType === "cliente"
                  ? "bg-rose-500/15 text-rose-700 dark:text-rose-300 ring-1 ring-rose-500/50 shadow-soft"
                  : "text-muted hover:text-foreground"
              }`}
            >
              <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-rose-600" aria-hidden />
              <span>Devolución a Cliente</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setRefundType("gasto");
                setMoneda("USD");
              }}
              className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                refundType === "gasto"
                  ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 ring-1 ring-emerald-500/50 shadow-soft"
                  : "text-muted hover:text-foreground"
              }`}
            >
              <ArrowDownLeft className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden />
              <span>Reintegro de Gasto</span>
            </button>
          </div>
        </div>

        {/* Campos Condicionales: Cliente vs Gasto */}
        {refundType === "cliente" ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div>
              <label htmlFor="refund-client" className="block text-[11px] font-bold uppercase tracking-wider text-muted mb-1">
                Cliente (Opcional)
              </label>
              <select
                id="refund-client"
                value={selectedClienteId}
                onChange={(e) => setSelectedClienteId(e.target.value)}
                className="w-full rounded-xl border border-border/80 bg-surface px-2.5 py-1.5 text-xs font-semibold text-foreground focus:border-primary focus:outline-none"
              >
                <option value="">-- Cliente --</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre} ({c.cedula_tipo}-{c.cedula_numero})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="refund-order" className="block text-[11px] font-bold uppercase tracking-wider text-muted mb-1">
                Pedido (Opcional)
              </label>
              <select
                id="refund-order"
                value={selectedPedidoId}
                onChange={(e) => setSelectedPedidoId(e.target.value)}
                className="w-full rounded-xl border border-border/80 bg-surface px-2.5 py-1.5 text-xs font-semibold text-foreground focus:border-primary focus:outline-none"
              >
                <option value="">-- Pedido --</option>
                {recentOrders.slice(0, 15).map((o) => (
                  <option key={o.id} value={o.id}>
                    #{o.id.slice(0, 6)} - {formatUsd(o.monto_total_usd)}
                  </option>
                ))}
              </select>
            </div>
          </div>
        ) : (
          <div>
            <label htmlFor="refund-expense" className="block text-[11px] font-bold uppercase tracking-wider text-muted mb-1">
              Gasto Original a Reintegrar (Opcional)
            </label>
            <select
              id="refund-expense"
              value={selectedGastoId}
              onChange={(e) => setSelectedGastoId(e.target.value)}
              className="w-full rounded-xl border border-border/80 bg-surface px-2.5 py-1.5 text-xs font-semibold text-foreground focus:border-primary focus:outline-none"
            >
              <option value="">-- Seleccionar egreso previo --</option>
              {recentExpenses
                .filter((m) => m.tipo === "egreso")
                .slice(0, 15)
                .map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.categoria.toUpperCase()} - {formatUsd(g.monto_usd)} ({g.notas || "Sin notas"})
                  </option>
                ))}
            </select>
          </div>
        )}

        {/* Cuenta / Caja */}
        <div>
          <label htmlFor="refund-account" className="block text-[11px] font-bold uppercase tracking-wider text-muted mb-1">
            {refundType === "cliente" ? "Caja a debitar *" : "Caja receptora *"}
          </label>
          <select
            id="refund-account"
            required
            value={cajaCuentaId}
            onChange={(e) => {
              setCajaCuentaId(e.target.value);
              const acc = accounts.find((a) => a.id === e.target.value);
              if (acc) setMoneda(acc.moneda);
            }}
            className="w-full rounded-xl border border-border/80 bg-surface px-2.5 py-2 text-xs font-semibold text-foreground focus:border-primary focus:outline-none"
          >
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.nombre} ({a.moneda}) — Saldo: {a.moneda === "USD" ? formatUsd(a.saldo_actual_usd) : formatVes(a.saldo_actual_ves)}
              </option>
            ))}
          </select>
        </div>

        {/* Monto y Moneda */}
        <div className="flex gap-2">
          <div className="flex-1">
            <label htmlFor="refund-monto" className="block text-[11px] font-bold uppercase tracking-wider text-muted mb-1">
              Monto *
            </label>
            <input
              id="refund-monto"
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
            <label htmlFor="refund-moneda" className="block text-[11px] font-bold uppercase tracking-wider text-muted mb-1">
              Moneda
            </label>
            <select
              id="refund-moneda"
              value={moneda}
              onChange={(e) => setMoneda(e.target.value as Currency)}
              className="w-full rounded-xl border border-border/80 bg-surface px-2.5 py-2 text-xs font-semibold text-foreground focus:border-primary focus:outline-none"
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

        {/* Motivo de Auditoría */}
        <div>
          <label htmlFor="refund-motivo" className="block text-xs font-semibold text-foreground mb-1">
            Motivo o justificación *
          </label>
          <input
            id="refund-motivo"
            type="text"
            required
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            placeholder={
              refundType === "cliente"
                ? "Ej. Devolución producto / Pago duplicado"
                : "Ej. Sobrante viáticos ruta"
            }
            className="w-full rounded-xl border border-border/80 bg-surface px-3 py-2 text-xs font-semibold text-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
          />
        </div>

        {/* Referencia */}
        <div>
          <label htmlFor="refund-ref" className="block text-xs font-semibold text-foreground mb-1">
            Referencia (opcional)
          </label>
          <input
            id="refund-ref"
            type="text"
            value={referencia}
            onChange={(e) => setReferencia(e.target.value)}
            placeholder="Ej. REF-88123"
            className="w-full rounded-xl border border-border/80 bg-surface px-3 py-2 text-xs font-semibold text-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
          />
        </div>

        <div className="grid grid-cols-2 sm:flex sm:items-center sm:justify-end gap-2 pt-3 border-t border-border/70 pb-1">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={onClose}
            disabled={isSubmitting}
            className="w-full sm:w-auto h-10 sm:h-9 justify-center text-xs font-semibold"
          >
            Cancelar
          </Button>
          <Button
            type="submit"
            variant="primary"
            size="sm"
            disabled={isSubmitting}
            className={`w-full sm:w-auto h-10 sm:h-9 justify-center gap-1.5 text-xs font-bold ${refundType === "cliente" ? "bg-rose-600 hover:bg-rose-700 text-white" : ""}`}
          >
            <RotateCcw className="h-4 w-4" aria-hidden />
            <span>{isSubmitting ? "Procesando..." : refundType === "cliente" ? "Emitir Reembolso" : "Reintegrar"}</span>
          </Button>
        </div>
      </form>
    </Modal>
  );
}
