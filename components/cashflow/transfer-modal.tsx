"use client";

import { useState } from "react";
import { ArrowLeftRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { formatUsd, formatVes } from "@/lib/utils/format";
import type { CashAccount, Currency } from "@/types";
import type { TransferCashInput } from "@/lib/data/provider";

export interface TransferModalProps {
  open: boolean;
  onClose: () => void;
  accounts: CashAccount[];
  currentExchangeRate: number;
  currentUserId: string;
  onSubmit: (input: TransferCashInput) => Promise<void>;
}

export function TransferModal({
  open,
  onClose,
  accounts,
  currentExchangeRate,
  currentUserId,
  onSubmit,
}: TransferModalProps) {
  const [originId, setOriginId] = useState<string>(accounts[0]?.id ?? "");
  const [destId, setDestId] = useState<string>(accounts[1]?.id ?? "");
  const [moneda, setMoneda] = useState<Currency>("USD");
  const [monto, setMonto] = useState<string>("");
  const [referencia, setReferencia] = useState<string>("");
  const [notas, setNotas] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const numMonto = parseFloat(monto) || 0;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!originId || !destId) {
      setError("Seleccione las cuentas de origen y destino");
      return;
    }
    if (originId === destId) {
      setError("La cuenta de destino debe ser diferente a la de origen");
      return;
    }
    if (numMonto <= 0) {
      setError("El monto a transferir debe ser mayor a cero");
      return;
    }

    try {
      setIsSubmitting(true);
      setError(null);

      await onSubmit({
        caja_origen_id: originId,
        caja_destino_id: destId,
        monto: numMonto,
        moneda,
        tasa_aplicada: currentExchangeRate > 0 ? currentExchangeRate : 1,
        referencia: referencia.trim() || null,
        registrado_por: currentUserId,
        notas: notas.trim() || null,
      });

      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al procesar transferencia");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      titulo="Traspaso / Transferencia entre Cuentas"
      className="max-w-md"
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {error && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs font-semibold text-danger">
            {error}
          </div>
        )}

        {/* Origin Account */}
        <Field label="Cuenta / Caja de Origen (Debitar)" required>
          <Select
            value={originId}
            onChange={(e) => {
              setOriginId(e.target.value);
              const selected = accounts.find((a) => a.id === e.target.value);
              if (selected) setMoneda(selected.moneda);
            }}
          >
            {accounts.map((acc) => (
              <option key={acc.id} value={acc.id}>
                {acc.nombre} ({acc.moneda === "USD" ? formatUsd(acc.saldo_actual_usd) : formatVes(acc.saldo_actual_ves)})
              </option>
            ))}
          </Select>
        </Field>

        {/* Destination Account */}
        <Field label="Cuenta / Caja de Destino (Acreditar)" required>
          <Select
            value={destId}
            onChange={(e) => setDestId(e.target.value)}
          >
            {accounts
              .filter((a) => a.id !== originId)
              .map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {acc.nombre} ({acc.moneda === "USD" ? formatUsd(acc.saldo_actual_usd) : formatVes(acc.saldo_actual_ves)})
                </option>
              ))}
          </Select>
        </Field>

        {/* Currency & Amount */}
        <div className="grid grid-cols-2 gap-3">
          <Field label="Moneda" required>
            <Select
              value={moneda}
              onChange={(e) => setMoneda(e.target.value as Currency)}
            >
              <option value="USD">Dólares (USD $)</option>
              <option value="VES">Bolívares (VES Bs)</option>
            </Select>
          </Field>

          <Field label={`Monto (${moneda})`} required>
            <Input
              type="number"
              step="0.01"
              min="0.01"
              placeholder="0.00"
              value={monto}
              onChange={(e) => setMonto(e.target.value)}
              required
            />
          </Field>
        </div>

        {/* Reference / Deposit Slip */}
        <Field label="Referencia / Nro de Comprobante de Depósito (Opcional)">
          <Input
            type="text"
            placeholder="Ej. DEP-99120, PLANILLA-TAQUILLA"
            value={referencia}
            onChange={(e) => setReferencia(e.target.value)}
          />
        </Field>

        {/* Notes */}
        <Field label="Notas o justificación">
          <Input
            type="text"
            placeholder="Ej. Depósito de cobranza en efectivo a cuenta corriente"
            value={notas}
            onChange={(e) => setNotas(e.target.value)}
          />
        </Field>

        <div className="grid grid-cols-2 sm:flex sm:items-center sm:justify-end gap-2 pt-3 border-t border-border/70 pb-1">
          <Button
            type="button"
            variant="secondary"
            onClick={onClose}
            disabled={isSubmitting}
            className="w-full sm:w-auto h-10 sm:h-9 justify-center text-xs font-semibold"
          >
            Cancelar
          </Button>
          <Button
            type="submit"
            variant="primary"
            disabled={isSubmitting}
            className="w-full sm:w-auto h-10 sm:h-9 justify-center gap-1.5 text-xs font-bold"
          >
            <ArrowLeftRight className="h-4 w-4" aria-hidden />
            <span>{isSubmitting ? "Procesando..." : "Confirmar Traspaso"}</span>
          </Button>
        </div>
      </form>
    </Modal>
  );
}
