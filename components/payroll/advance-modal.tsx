"use client";

import { useState } from "react";
import { HandCoins } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SheetDrawer } from "@/components/ui/sheet-drawer";
import { toDateOnly } from "@/lib/utils/date";
import type { CreatePayrollAdvanceInput } from "@/lib/data/provider";
import type { Profile } from "@/types";

interface AdvanceModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (input: CreatePayrollAdvanceInput) => Promise<void>;
  profiles: Profile[];
  currentUserId: string;
  isApprover: boolean; // owner or admin
}

const QUICK_AMOUNTS = [10, 20, 50, 100];

export function AdvanceModal({
  open,
  onClose,
  onSubmit,
  profiles,
  currentUserId,
  isApprover,
}: AdvanceModalProps) {
  const [colaboradorId, setColaboradorId] = useState(profiles[0]?.id || "");
  const [monto, setMonto] = useState("");
  const [motivo, setMotivo] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const montoNum = parseFloat(monto);
    if (isNaN(montoNum) || montoNum <= 0) {
      setError("Ingresa un monto válido mayor a 0");
      return;
    }
    if (!motivo.trim()) {
      setError("Especifica el motivo o justificación del adelanto");
      return;
    }
    if (!colaboradorId) {
      setError("Selecciona el colaborador");
      return;
    }

    try {
      setSubmitting(true);
      setError(null);
      await onSubmit({
        colaborador_id: colaboradorId,
        monto_usd: montoNum,
        motivo: motivo.trim(),
        fecha_solicitud: toDateOnly(new Date().toISOString()),
        aprobado_por: isApprover ? currentUserId : undefined,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al registrar el adelanto");
    } finally {
      setSubmitting(false);
    }
  }

  const addQuickAmount = (val: number) => {
    const current = parseFloat(monto) || 0;
    setMonto((current + val).toString());
  };

  return (
    <SheetDrawer
      open={open}
      onClose={onClose}
      title="Registrar Adelanto / Préstamo"
      headerExtra={
        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 text-xs font-bold">
          <HandCoins className="w-3.5 h-3.5" />
          <span>Anticipo</span>
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {error && (
          <div className="p-3 bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 text-xs rounded-xl font-medium">
            {error}
          </div>
        )}

        {/* Colaborador */}
        <div>
          <label className="block text-xs font-semibold text-foreground mb-1">
            Colaborador *
          </label>
          <select
            value={colaboradorId}
            onChange={(e) => setColaboradorId(e.target.value)}
            className="w-full h-11 px-3 bg-surface border border-border rounded-xl text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary"
            required
          >
            {profiles.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.role.toUpperCase()})
              </option>
            ))}
          </select>
        </div>

        {/* Monto USD */}
        <div>
          <label className="block text-xs font-semibold text-foreground mb-1">
            Monto Solicitado (USD) *
          </label>
          <div className="relative">
            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted text-sm font-bold">
              $
            </span>
            <input
              type="number"
              step="0.5"
              min="1"
              value={monto}
              onChange={(e) => setMonto(e.target.value)}
              placeholder="0,00"
              className="w-full h-11 pl-8 pr-3 bg-surface border border-border rounded-xl text-sm font-bold text-foreground placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary"
              required
            />
          </div>

          {/* Quick chips */}
          <div className="flex items-center gap-1.5 flex-wrap pt-2">
            <span className="text-xs font-semibold text-muted mr-1">Rápido:</span>
            {QUICK_AMOUNTS.map((amt) => (
              <button
                key={amt}
                type="button"
                onClick={() => addQuickAmount(amt)}
                className="px-2.5 py-1 text-xs font-semibold rounded-lg bg-surface-raised border border-border-subtle hover:border-brand-primary/40 text-foreground transition active:scale-95 cursor-pointer"
              >
                +${amt}
              </button>
            ))}
            {monto && parseFloat(monto) > 0 ? (
              <button
                type="button"
                onClick={() => setMonto("")}
                className="px-2 py-1 text-xs font-medium rounded-lg text-muted hover:text-foreground transition cursor-pointer"
              >
                Limpiar
              </button>
            ) : null}
          </div>
        </div>

        {/* Motivo */}
        <div>
          <label className="block text-xs font-semibold text-foreground mb-1">
            Motivo o justificación *
          </label>
          <textarea
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            rows={2}
            placeholder="Motivo del adelanto o préstamo"
            className="w-full p-3 bg-surface border border-border rounded-xl text-xs text-foreground placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary resize-none"
            required
          />
        </div>

        {/* Explanatory note */}
        <div className="p-3 bg-surface-raised border border-border-subtle rounded-xl flex items-start gap-2.5 text-xs text-muted">
          <HandCoins className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            {isApprover
              ? "Como Gerencia, este anticipo quedará aprobado de inmediato para descontarse automáticamente en la próxima nómina."
              : "La solicitud quedará registrada en estado pendiente de aprobación por el Administrador o Dueño."}
          </p>
        </div>

        {/* Actions */}
        <div className="flex items-center justify-end gap-2 pt-2 border-t border-border-subtle">
          <Button
            type="button"
            variant="ghost"
            onClick={onClose}
            disabled={submitting}
            className="text-xs h-10 px-4"
          >
            Cancelar
          </Button>
          <Button
            type="submit"
            disabled={submitting}
            className="text-xs font-semibold h-10 px-5 rounded-xl shadow-xs"
          >
            {submitting ? "Guardando..." : isApprover ? "Aprobar y Registrar" : "Solicitar Adelanto"}
          </Button>
        </div>
      </form>
    </SheetDrawer>
  );
}
