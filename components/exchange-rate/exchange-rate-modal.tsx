"use client";

import { useEffect, useState } from "react";
import { TrendingUp, RefreshCw, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Spinner } from "@/components/ui/spinner";
import { getDataProvider } from "@/lib/data";
import {
  saveLocalExchangeRate,
  fetchOfficialExchangeRate,
  type ExchangeCurrency,
} from "@/lib/domain/exchange-rate";
import type { ExchangeRate } from "@/types";

export interface ExchangeRateModalProps {
  open: boolean;
  onClose: () => void;
  tasaActual?: number | null;
  divisaInicial?: ExchangeCurrency;
  onActualizado?: (nuevaTasa: ExchangeRate) => void;
}

export type TasaModalProps = ExchangeRateModalProps;

export function ExchangeRateModal({
  open,
  onClose,
  tasaActual: currentRate,
  divisaInicial: initialCurrency = "USD",
  onActualizado: onUpdated,
}: ExchangeRateModalProps) {
  const [currency, setCurrency] = useState<ExchangeCurrency>(initialCurrency);
  const [rateInput, setRateInput] = useState("");
  const [source, setSource] = useState<"BCV" | "manual">("BCV");
  const [activeRate, setActiveRate] = useState<number | null>(currentRate ?? null);
  const [isFetchingBcv, setIsFetchingBcv] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [bcvFeedback, setBcvFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let active = true;
    const provider = getDataProvider();
    if (provider.getTasaActual) {
      provider.getTasaActual(initialCurrency).then((row) => {
        if (!active) return;
        setCurrency(initialCurrency);
        setActiveRate(currentRate ?? row?.tasa ?? (initialCurrency === "EUR" ? 46.2 : 42.5));
      });
    }
    return () => {
      active = false;
    };
  }, [open, initialCurrency, currentRate]);

  async function changeCurrency(nextCurrency: ExchangeCurrency) {
    setCurrency(nextCurrency);
    setRateInput("");
    setError(null);
    setBcvFeedback(null);
    const provider = getDataProvider();
    if (provider.getTasaActual) {
      const row = await provider.getTasaActual(nextCurrency);
      setActiveRate(row?.tasa ?? (nextCurrency === "EUR" ? 46.2 : 42.5));
    }
  }

  async function queryBcvRate() {
    setIsFetchingBcv(true);
    setError(null);
    setBcvFeedback(null);
    try {
      const official = await fetchOfficialExchangeRate(currency);
      if (official && official > 0) {
        setRateInput(official.toFixed(2));
        setSource("BCV");
        setBcvFeedback(`Tasa oficial del BCV obtenida: ${official.toFixed(2)} Bs`);
      } else {
        setError("No se pudo obtener la tasa desde la API del BCV. Escribe el valor manualmente.");
      }
    } catch {
      setError("Error de red al consultar el BCV.");
    } finally {
      setIsFetchingBcv(false);
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const numericRate = Number(rateInput.replace(",", "."));
    if (!Number.isFinite(numericRate) || numericRate <= 0) {
      setError("Ingresa un valor de tasa válido mayor a 0.");
      return;
    }

    setIsSaving(true);
    setError(null);
    try {
      const created = await getDataProvider().createTasa({
        tasa: numericRate,
        moneda_origen: currency,
        fuente: source,
      });
      saveLocalExchangeRate(created.tasa, currency);
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("tasa:actualizada", { detail: created }));
      }
      onUpdated?.(created);
      setRateInput("");
      onClose();
    } catch {
      setError("No se pudo guardar la nueva tasa. Intenta de nuevo.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      titulo="Ajuste de tasa de cambio (BCV / Personalizada)"
      onClose={onClose}
      className="max-w-md"
    >
      <form onSubmit={handleSave} className="flex flex-col gap-4">
        <div className="flex rounded-xl bg-surface-muted p-1 border border-border/70">
          <button
            type="button"
            onClick={() => changeCurrency("USD")}
            className={`flex-1 py-2 text-xs font-bold rounded-lg transition-colors ${
              currency === "USD"
                ? "bg-surface text-foreground shadow-2xs"
                : "text-muted hover:text-foreground"
            }`}
          >
            Dólar ($ USD)
          </button>
          <button
            type="button"
            onClick={() => changeCurrency("EUR")}
            className={`flex-1 py-2 text-xs font-bold rounded-lg transition-colors ${
              currency === "EUR"
                ? "bg-surface text-foreground shadow-2xs"
                : "text-muted hover:text-foreground"
            }`}
          >
            Euro (€ EUR)
          </button>
        </div>

        {activeRate ? (
          <div className="flex items-center justify-between rounded-xl border border-border/70 bg-surface-muted/60 p-3.5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary-soft text-primary">
                <TrendingUp className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-xs font-semibold text-muted">Tasa vigente guardada</p>
                <p className="text-base font-extrabold text-foreground font-mono">
                  1 {currency === "EUR" ? "EUR (€)" : "USD ($)"} = {activeRate.toFixed(2)} Bs
                </p>
              </div>
            </div>
            <span className="text-xs font-semibold text-muted bg-surface px-2.5 py-1 rounded-lg border border-border/60">
              Actual: {activeRate}
            </span>
          </div>
        ) : null}

        <div className="flex flex-col gap-1.5">
          <Button
            type="button"
            variant="outline"
            onClick={queryBcvRate}
            disabled={isFetchingBcv}
            className="w-full min-h-10 text-xs font-semibold gap-2 border-primary/30 text-primary hover:bg-primary-soft"
          >
            {isFetchingBcv ? (
              <Spinner className="h-4 w-4" />
            ) : (
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
            )}
            Consultar tasa oficial del BCV ahora ({currency})
          </Button>
          {bcvFeedback ? (
            <p className="flex items-center gap-1.5 text-xs text-success font-medium">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              {bcvFeedback}
            </p>
          ) : null}
        </div>

        <Field
          label={`Nueva tasa de cambio (Bs por 1 ${currency === "EUR" ? "EUR" : "USD"})`}
          htmlFor="f-nueva-tasa"
          error={error ?? undefined}
        >
          <Input
            id="f-nueva-tasa"
            type="text"
            inputMode="decimal"
            placeholder={currency === "EUR" ? "Ej: 46.50" : "Ej: 42.80"}
            value={rateInput}
            onChange={(e) => {
              setRateInput(e.target.value);
              if (error) setError(null);
            }}
            required
            autoFocus
          />
        </Field>

        <Field label="Modalidad / Fuente" htmlFor="f-fuente-tasa">
          <Select
            id="f-fuente-tasa"
            value={source}
            onChange={(e) => setSource(e.target.value as "BCV" | "manual")}
          >
            <option value="BCV">Oficial (Tasa BCV)</option>
            <option value="manual">Tasa personalizada / Operativa interna</option>
          </Select>
        </Field>

        <div className="flex gap-3 pt-2">
          <Button
            type="button"
            variant="secondary"
            className="flex-1 min-h-12 text-xs font-bold"
            onClick={onClose}
            disabled={isSaving}
          >
            Cancelar
          </Button>
          <Button
            type="submit"
            variant="primary"
            className="flex-1 min-h-12 text-xs font-bold gap-2"
            disabled={isSaving}
          >
            {isSaving ? <Spinner className="h-4 w-4" /> : null}
            Actualizar tasa {currency}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export const TasaModal = ExchangeRateModal;
