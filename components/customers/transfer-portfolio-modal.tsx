"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { AlertCircle, ArrowRightLeft, Check, CheckCircle2, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { FilterSelect } from "@/components/ui/filter-drawer";
import { Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { StatusBanner } from "@/components/ui/status-banner";
import { getDataProvider } from "@/lib/data";
import { transferCustomerPortfolio } from "@/lib/data/portfolio-transfers";
import type { Customer, Profile, Zone } from "@/types";

export interface TransferPortfolioModalProps {
  open: boolean;
  onClose: () => void;
  customers: Customer[];
  zones: Zone[];
  initialCustomerIds?: string[];
  onTransferred?: () => void;
}

type TransferScope = "cliente" | "zona";

export function TransferPortfolioModal({
  open,
  onClose,
  customers,
  zones,
  initialCustomerIds,
  onTransferred,
}: TransferPortfolioModalProps) {
  const [supervisors, setSupervisors] = useState<Profile[]>([]);
  const [scope, setScope] = useState<TransferScope>("cliente");
  const [selectedCustomerIds, setSelectedCustomerIds] = useState<string[]>(
    () => initialCustomerIds ?? [],
  );
  const [customerSearch, setCustomerSearch] = useState("");
  const [selectedZoneId, setSelectedZoneId] = useState("");
  const [targetSupervisorId, setTargetSupervisorId] = useState("");
  const [motivo, setMotivo] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let active = true;
    getDataProvider()
      .listProfiles("supervisor")
      .then((list) => {
        if (!active) return;
        setSupervisors(
          list
            .filter((p) => p.activo !== false)
            .sort((a, b) => a.name.localeCompare(b.name, "es", { sensitivity: "base" })),
        );
      })
      .catch(() => {
        if (active) setSupervisors([]);
      });
    return () => {
      active = false;
    };
  }, [open]);

  const activeCustomers = useMemo(
    () =>
      customers
        .filter((c) => c.deleted_at === null)
        .sort((a, b) => a.nombre.localeCompare(b.nombre, "es", { sensitivity: "base" })),
    [customers],
  );

  const sortedZones = useMemo(
    () =>
      [...zones].sort((a, b) =>
        a.nombre.localeCompare(b.nombre, "es", { sensitivity: "base" }),
      ),
    [zones],
  );

  const filteredCustomers = useMemo(() => {
    const query = customerSearch.trim().toLowerCase();
    if (!query) return activeCustomers;
    return activeCustomers.filter((c) => {
      const idText = `${c.cedula_tipo}-${c.cedula_numero}`.toLowerCase();
      return (
        c.nombre.toLowerCase().includes(query) ||
        idText.includes(query) ||
        (c.telefono ?? "").toLowerCase().includes(query)
      );
    });
  }, [activeCustomers, customerSearch]);

  const selectedCustomerSet = useMemo(
    () => new Set(selectedCustomerIds),
    [selectedCustomerIds],
  );

  const targetCustomerIds = useMemo(() => {
    if (scope === "cliente") {
      return selectedCustomerIds;
    }
    if (!selectedZoneId) return [];
    return activeCustomers.filter((c) => c.zona_id === selectedZoneId).map((c) => c.id);
  }, [scope, selectedCustomerIds, selectedZoneId, activeCustomers]);

  function toggleCustomerSelection(customerId: string) {
    setSelectedCustomerIds((prev) =>
      prev.includes(customerId)
        ? prev.filter((id) => id !== customerId)
        : [...prev, customerId],
    );
  }

  function handleSelectAllFiltered() {
    setSelectedCustomerIds((prev) => {
      const merged = new Set(prev);
      for (const c of filteredCustomers) {
        merged.add(c.id);
      }
      return Array.from(merged);
    });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setError(null);
    setSuccessMsg(null);

    setSubmitting(true);
    const result = await transferCustomerPortfolio({
      clienteIds: targetCustomerIds,
      supervisorDestinoId: targetSupervisorId,
      motivo,
    });
    setSubmitting(false);

    if (result.error) {
      setError(result.error);
      return;
    }

    setSuccessMsg(
      `Traspaso completado (${result.transferredCount} cliente${
        result.transferredCount === 1 ? "" : "s"
      } con historial completo asignado).`,
    );
    setMotivo("");
    onTransferred?.();
  }

  return (
    <Modal open={open} title="Traspasar cartera de supervisor" onClose={onClose}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <p className="text-xs text-muted">
          El supervisor destino obtendrá visibilidad sobre los pedidos y cobros vigentes e
          históricos de los clientes traspasados.
        </p>

        {error ? (
          <StatusBanner tone="danger" icon={AlertCircle} role="alert">
            {error}
          </StatusBanner>
        ) : null}

        {successMsg ? (
          <StatusBanner tone="success" icon={CheckCircle2}>
            {successMsg}
          </StatusBanner>
        ) : null}

        <FilterSelect
          id="transfer-scope"
          label="Tipo de traspaso"
          value={scope}
          defaultValue="cliente"
          onChange={(val) => {
            setScope((val || "cliente") as TransferScope);
            setError(null);
            setSuccessMsg(null);
          }}
          options={[
            { id: "cliente", label: "Por clientes específicos" },
            { id: "zona", label: "Por zona completa" },
          ]}
        />

        {scope === "cliente" ? (
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-foreground/80">
                Clientes ({selectedCustomerIds.length} seleccionado
                {selectedCustomerIds.length === 1 ? "" : "s"})
              </span>
              <div className="flex items-center gap-2 text-xs">
                {filteredCustomers.length > 0 ? (
                  <button
                    type="button"
                    onClick={handleSelectAllFiltered}
                    className="font-semibold text-primary hover:underline cursor-pointer"
                  >
                    Seleccionar ({filteredCustomers.length})
                  </button>
                ) : null}
                {selectedCustomerIds.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => setSelectedCustomerIds([])}
                    className="font-medium text-muted hover:text-foreground cursor-pointer"
                  >
                    Limpiar
                  </button>
                ) : null}
              </div>
            </div>

            <div className="flex items-center gap-2 rounded-xl border border-border/70 bg-surface px-3 h-10 focus-within:border-primary focus-within:ring-1 focus-within:ring-primary">
              <Search className="h-3.5 w-3.5 shrink-0 text-muted" aria-hidden />
              <input
                type="text"
                value={customerSearch}
                onChange={(e) => setCustomerSearch(e.target.value)}
                placeholder="Buscar cliente por nombre o cédula…"
                aria-label="Buscar clientes para traspaso"
                className="w-full bg-transparent text-xs text-foreground placeholder:text-muted focus:outline-none"
              />
              {customerSearch ? (
                <button
                  type="button"
                  onClick={() => setCustomerSearch("")}
                  aria-label="Limpiar búsqueda"
                  className="text-muted hover:text-foreground cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" aria-hidden />
                </button>
              ) : null}
            </div>

            <div
              role="listbox"
              aria-multiselectable="true"
              aria-label="Lista de clientes para traspaso"
              className="max-h-48 overflow-y-auto rounded-xl border border-border/70 bg-surface divide-y divide-border/50"
            >
              {filteredCustomers.length === 0 ? (
                <p className="py-5 text-center text-xs text-muted">
                  Sin clientes coincidentes.
                </p>
              ) : (
                filteredCustomers.map((c) => {
                  const isSelected = selectedCustomerSet.has(c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => toggleCustomerSelection(c.id)}
                      className={`flex w-full min-h-[44px] items-center gap-2.5 px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                        isSelected
                          ? "bg-primary-soft/40 text-foreground"
                          : "hover:bg-surface-muted/60 text-foreground"
                      }`}
                    >
                      <span
                        aria-hidden
                        className={`flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded border transition-colors ${
                          isSelected
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border-strong bg-surface"
                        }`}
                      >
                        {isSelected ? <Check className="h-3 w-3" /> : null}
                      </span>
                      <span className="min-w-0 flex-1 truncate font-medium">
                        {c.nombre}
                      </span>
                      <span className="shrink-0 font-mono text-xs text-muted">
                        {c.cedula_tipo}-{c.cedula_numero}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-1">
            <FilterSelect
              id="transfer-zone"
              label="Zona"
              value={selectedZoneId}
              defaultValue=""
              placeholder="Selecciona una zona…"
              searchPlaceholder="Buscar zona…"
              emptyLabel="Sin zonas coincidentes"
              onChange={(val) => setSelectedZoneId(val)}
              options={sortedZones.map((z) => ({
                id: z.id,
                label: z.nombre,
              }))}
            />
            <span className="text-xs text-muted px-0.5">
              {targetCustomerIds.length} cliente(s) en esta zona
            </span>
          </div>
        )}

        <FilterSelect
          id="transfer-supervisor"
          label="Supervisor destino"
          value={targetSupervisorId}
          defaultValue=""
          placeholder="Selecciona un supervisor…"
          searchPlaceholder="Buscar supervisor…"
          emptyLabel="Sin supervisores coincidentes"
          onChange={(val) => setTargetSupervisorId(val)}
          options={supervisors.map((s) => ({
            id: s.id,
            label: s.name,
          }))}
        />

        <Field label="Motivo del traspaso" htmlFor="transfer-reason" required>
          <Textarea
            id="transfer-reason"
            placeholder="Ej. Reasignación de ruta por cobertura de zona"
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
          />
        </Field>

        <div className="flex flex-wrap justify-end gap-2 pt-1">
          <Button
            type="button"
            variant="secondary"
            onClick={onClose}
            disabled={submitting}
            className="min-h-[44px]"
          >
            Cerrar
          </Button>
          <Button
            type="submit"
            disabled={submitting || targetCustomerIds.length === 0 || !targetSupervisorId}
            className="min-h-[44px]"
          >
            <ArrowRightLeft className="h-4 w-4 mr-1.5" aria-hidden />
            {submitting
              ? "Traspasando…"
              : targetCustomerIds.length > 1
                ? `Traspasar (${targetCustomerIds.length})`
                : "Confirmar"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
