"use client";

import { useState } from "react";
import { TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Spinner } from "@/components/ui/spinner";
import { getDataProvider } from "@/lib/data";
import type { TasaCambio } from "@/types";

export interface TasaModalProps {
  open: boolean;
  onClose: () => void;
  tasaActual?: number | null;
  onActualizado?: (nuevaTasa: TasaCambio) => void;
}

export function TasaModal({
  open,
  onClose,
  tasaActual,
  onActualizado,
}: TasaModalProps) {
  const [tasaInput, setTasaInput] = useState("");
  const [fuente, setFuente] = useState<"BCV" | "manual">("BCV");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleGuardar(e: React.FormEvent) {
    e.preventDefault();
    const valor = Number(tasaInput.replace(",", "."));
    if (!Number.isFinite(valor) || valor <= 0) {
      setError("Ingresa un valor de tasa válido mayor a 0.");
      return;
    }

    setGuardando(true);
    setError(null);
    try {
      const nueva = await getDataProvider().createTasa({
        tasa: valor,
        fuente,
      });
      onActualizado?.(nueva);
      setTasaInput("");
      onClose();
    } catch {
      setError("No se pudo guardar la nueva tasa. Intenta de nuevo.");
    } finally {
      setGuardando(false);
    }
  }

  return (
    <Modal open={open} titulo="Tasa del día (USD / VES)" onClose={onClose} className="max-w-md">
      <form onSubmit={handleGuardar} className="flex flex-col gap-4">
        {tasaActual ? (
          <div className="flex items-center justify-between rounded-xl border border-border/70 bg-surface-muted/60 p-3.5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary-soft text-primary">
                <TrendingUp className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-xs font-semibold text-muted">Tasa vigente</p>
                <p className="text-base font-extrabold text-foreground font-mono">
                  1 USD = {tasaActual.toFixed(2)} Bs
                </p>
              </div>
            </div>
            <span className="text-xs font-semibold text-muted bg-surface px-2.5 py-1 rounded-lg border border-border/60">
              Actual: {tasaActual}
            </span>
          </div>
        ) : null}

        <Field label="Nueva tasa de cambio (Bs por 1 USD)" htmlFor="f-nueva-tasa" error={error ?? undefined}>
          <Input
            id="f-nueva-tasa"
            type="text"
            inputMode="decimal"
            placeholder="Ej: 48.50"
            value={tasaInput}
            onChange={(e) => {
              setTasaInput(e.target.value);
              if (error) setError(null);
            }}
            required
            autoFocus
          />
        </Field>

        <Field label="Fuente de referencia" htmlFor="f-fuente-tasa">
          <Select
            id="f-fuente-tasa"
            value={fuente}
            onChange={(e) => setFuente(e.target.value as "BCV" | "manual")}
          >
            <option value="BCV">Oficial (BCV)</option>
            <option value="manual">Manual / Operativa</option>
          </Select>
        </Field>

        <div className="flex gap-3 pt-2">
          <Button
            type="button"
            variant="secondary"
            className="flex-1 min-h-12 text-xs font-bold"
            onClick={onClose}
            disabled={guardando}
          >
            Cancelar
          </Button>
          <Button
            type="submit"
            variant="primary"
            className="flex-1 min-h-12 text-xs font-bold gap-2"
            disabled={guardando}
          >
            {guardando ? <Spinner className="h-4 w-4" /> : null}
            Actualizar tasa
          </Button>
        </div>
      </form>
    </Modal>
  );
}
