"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { AlertCircle, ArrowRightLeft, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Select, Textarea } from "@/components/ui/input";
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
  onTransferred?: () => void;
}

type TransferScope = "cliente" | "zona";

export function TransferPortfolioModal({
  open,
  onClose,
  customers,
  zones,
  onTransferred,
}: TransferPortfolioModalProps) {
  const [supervisors, setSupervisors] = useState<Profile[]>([]);
  const [scope, setScope] = useState<TransferScope>("cliente");
  const [selectedCustomerId, setSelectedCustomerId] = useState("");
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
        setSupervisors(list.filter((p) => p.activo !== false));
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

  const targetCustomerIds = useMemo(() => {
    if (scope === "cliente") {
      return selectedCustomerId ? [selectedCustomerId] : [];
    }
    if (!selectedZoneId) return [];
    return activeCustomers.filter((c) => c.zona_id === selectedZoneId).map((c) => c.id);
  }, [scope, selectedCustomerId, selectedZoneId, activeCustomers]);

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

        <Field label="Tipo de traspaso" htmlFor="transfer-scope">
          <Select
            id="transfer-scope"
            value={scope}
            onChange={(e) => {
              setScope(e.target.value as TransferScope);
              setError(null);
              setSuccessMsg(null);
            }}
          >
            <option value="cliente">Por cliente específico</option>
            <option value="zona">Por zona completa</option>
          </Select>
        </Field>

        {scope === "cliente" ? (
          <Field label="Cliente" htmlFor="transfer-customer" required>
            <Select
              id="transfer-customer"
              value={selectedCustomerId}
              onChange={(e) => setSelectedCustomerId(e.target.value)}
            >
              <option value="">Selecciona un cliente…</option>
              {activeCustomers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre} ({c.cedula_tipo}-{c.cedula_numero})
                </option>
              ))}
            </Select>
          </Field>
        ) : (
          <Field
            label="Zona"
            htmlFor="transfer-zone"
            hint={`${targetCustomerIds.length} cliente(s) en esta zona`}
            required
          >
            <Select
              id="transfer-zone"
              value={selectedZoneId}
              onChange={(e) => setSelectedZoneId(e.target.value)}
            >
              <option value="">Selecciona una zona…</option>
              {sortedZones.map((z) => (
                <option key={z.id} value={z.id}>
                  {z.nombre}
                </option>
              ))}
            </Select>
          </Field>
        )}

        <Field label="Supervisor destino" htmlFor="transfer-supervisor" required>
          <Select
            id="transfer-supervisor"
            value={targetSupervisorId}
            onChange={(e) => setTargetSupervisorId(e.target.value)}
          >
            <option value="">Selecciona un supervisor…</option>
            {supervisors.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>
        </Field>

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
          <Button type="submit" disabled={submitting} className="min-h-[44px]">
            <ArrowRightLeft className="h-4 w-4 mr-1.5" aria-hidden />
            {submitting ? "Traspasando..." : "Confirmar traspaso"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
