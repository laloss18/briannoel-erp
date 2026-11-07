"use client";

import { useState } from "react";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { toDateOnly } from "@/lib/utils/date";
import type { CreatePayrollPeriodInput } from "@/lib/data/provider";
import type { PayrollPeriodType } from "@/types";

interface NewPeriodModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (input: CreatePayrollPeriodInput) => Promise<void>;
  currentUserId: string;
}

export function NewPeriodModal({
  open,
  onClose,
  onSubmit,
  currentUserId,
}: NewPeriodModalProps) {
  const today = toDateOnly(new Date().toISOString());

  // Default to 7 days before today for weekly cycle
  const pastWeek = new Date();
  pastWeek.setDate(pastWeek.getDate() - 7);
  const defaultStart = toDateOnly(pastWeek.toISOString());

  const [tipoPeriodo, setTipoPeriodo] = useState<PayrollPeriodType>("semanal");
  const [fechaInicio, setFechaInicio] = useState(defaultStart);
  const [fechaFin, setFechaFin] = useState(today);
  const [notas, setNotas] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handlePeriodTypeChange(newType: PayrollPeriodType) {
    setTipoPeriodo(newType);
    const d = new Date(fechaInicio);
    if (newType === "semanal") {
      d.setDate(d.getDate() + 7);
    } else if (newType === "quincenal") {
      d.setDate(d.getDate() + 15);
    } else {
      d.setMonth(d.getMonth() + 1);
    }
    setFechaFin(toDateOnly(d.toISOString()));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!fechaInicio || !fechaFin) {
      setError("Indique las fechas de inicio y cierre");
      return;
    }
    if (fechaInicio > fechaFin) {
      setError("La fecha de inicio no puede ser posterior al cierre");
      return;
    }

    try {
      setSubmitting(true);
      setError(null);
      await onSubmit({
        tipo_periodo: tipoPeriodo,
        fecha_inicio: fechaInicio,
        fecha_fin: fechaFin,
        notas: notas.trim() || undefined,
        creada_por: currentUserId,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al crear el ciclo de nómina");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Nuevo Período de Nómina">
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {error && (
          <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl font-medium">
            {error}
          </div>
        )}

        {/* Tipo de Período Selector */}
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1.5">
            Periodicidad
          </label>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: "semanal", label: "Semanal", desc: "7 días" },
                { id: "quincenal", label: "Quincenal", desc: "15 días" },
                { id: "mensual", label: "Mensual", desc: "30 días" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => handlePeriodTypeChange(opt.id)}
                className={`flex flex-col items-center justify-center py-2 px-1 rounded-xl border text-center transition-all ${
                  tipoPeriodo === opt.id
                    ? "border-blue-600 bg-blue-50 text-blue-900 font-semibold shadow-xs"
                    : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                }`}
              >
                <span className="text-xs">{opt.label}</span>
                <span className="text-[10px] text-slate-700">{opt.desc}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Date Pickers */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1">
              Fecha Inicio *
            </label>
            <input
              type="date"
              value={fechaInicio}
              onChange={(e) => setFechaInicio(e.target.value)}
              className="w-full h-10 px-3 bg-white border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:border-blue-600"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1">
              Fecha Cierre *
            </label>
            <input
              type="date"
              value={fechaFin}
              onChange={(e) => setFechaFin(e.target.value)}
              className="w-full h-10 px-3 bg-white border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:border-blue-600"
              required
            />
          </div>
        </div>

        {/* Info Banner */}
        <div className="p-3 bg-blue-50/70 border border-blue-200/60 rounded-xl flex items-start gap-2 text-xs text-blue-900/90">
          <Sparkles className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
          <p>
            Al crear el ciclo, el sistema evaluará automáticamente las entregas y cobros
            del rango para calcular las comisiones de cada colaborador activo.
          </p>
        </div>

        {/* Notas Opcionales */}
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1">
            Notas u Observaciones (Opcional)
          </label>
          <input
            type="text"
            value={notas}
            onChange={(e) => setNotas(e.target.value)}
            placeholder="Ej. Cierre de ruta primera semana de Noviembre"
            className="w-full h-10 px-3 bg-white border border-slate-200 rounded-xl text-xs text-slate-800 placeholder:text-slate-700 focus:outline-none focus:border-blue-600"
          />
        </div>

        {/* Actions */}
        <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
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
            className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold h-10 px-5 rounded-xl shadow-xs"
          >
            {submitting ? "Calculando..." : "Abrir y Calcular Período"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
