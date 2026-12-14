"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Award,
  Check,
  CheckCircle2,
  Clock,
  Gift,
  Search,
  ShieldCheck,
  Undo2,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { FormActionBar } from "@/components/ui/form-action-bar";
import { Input, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { SheetDrawer } from "@/components/ui/sheet-drawer";
import type { PrizeEligibilityEvaluation } from "@/lib/domain/prizes";
import { cn } from "@/lib/utils/cn";
import { formatDate, formatNumber } from "@/lib/utils/format";
import { PRIZE_ELIGIBILITY_LABELS, PRIZE_ELIGIBILITY_TONES } from "@/lib/utils/labels";
import { useCurrencyRef } from "@/lib/hooks/use-currency-ref";
import type { Customer, Order, Prize, PrizeRedemption } from "@/types";

interface OrderPrizeCardProps {
  order: Order;
  customer: Customer | null;
  evaluation: PrizeEligibilityEvaluation;
  redemptions: PrizeRedemption[];
  prizes?: Prize[];
  showAmounts: boolean;
  canRedeem: boolean;
  canGrantConcession: boolean;
  canToggleMode: boolean;
  canRevokeRedemption: boolean;
  processing: boolean;
  getProfileName: (id: string | null) => string;
  onOpenRedeemModal: () => void;
  onOpenConcessionModal: () => void;
  onRevokeConcession: (motivo: string) => Promise<void>;
  onTogglePrizeMode: (
    nextConPremio: boolean,
    motivo?: string,
    selectedPrize?: { id: string; nombre: string } | null,
  ) => Promise<void>;
  onRevokeRedemption: (canjeId: string, motivo: string) => Promise<void>;
}

export function OrderPrizeCard({
  order,
  customer,
  evaluation,
  redemptions,
  prizes = [],
  showAmounts,
  canRedeem,
  canGrantConcession,
  canToggleMode,
  canRevokeRedemption,
  processing,
  getProfileName,
  onOpenRedeemModal,
  onOpenConcessionModal,
  onRevokeConcession,
  onTogglePrizeMode,
  onRevokeRedemption,
}: OrderPrizeCardProps) {
  const { formatRef } = useCurrencyRef();
  const [revokeTarget, setRevokeTarget] = useState<PrizeRedemption | null>(null);
  const [revokeReason, setRevokeReason] = useState("");
  const [revokeConcessionOpen, setRevokeConcessionOpen] = useState(false);
  const [revokeConcessionReason, setRevokeConcessionReason] = useState("");
  const [toggleConfirmOpen, setToggleConfirmOpen] = useState(false);
  const [toggleReason, setToggleReason] = useState("");
  const [selectedRefPrizeId, setSelectedRefPrizeId] = useState<string>(
    order.premio_solicitado_id ?? "",
  );
  const [prizeSearch, setPrizeSearch] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);

  const activePrizes = useMemo(
    () =>
      prizes
        .filter((p) => p.activo && p.deleted_at === null)
        .sort((a, b) => a.nombre.localeCompare(b.nombre, "es", { sensitivity: "base" })),
    [prizes],
  );

  const filteredPrizes = useMemo(() => {
    const q = prizeSearch.trim().toLowerCase();
    if (!q) return activePrizes;
    return activePrizes.filter(
      (p) =>
        p.nombre.toLowerCase().includes(q) ||
        (p.categoria ?? "").toLowerCase().includes(q),
    );
  }, [activePrizes, prizeSearch]);

  if (order.tipo_venta !== "credito" && !order.con_premio && redemptions.length === 0) {
    return null;
  }

  const activeRedemptions = redemptions.filter((r) => r.anulado_at === null && r.deleted_at === null);
  const annulledRedemptions = redemptions.filter((r) => r.anulado_at !== null && r.deleted_at === null);

  // Promoter view: strictly non-monetary status badge & summary (Rule 5)
  if (!showAmounts) {
    if (!order.con_premio && activeRedemptions.length === 0) return null;
    return (
      <Card className="flex flex-col gap-2.5 p-4 bg-surface">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Gift className="h-4.5 w-4.5 text-primary shrink-0" aria-hidden="true" />
            <span className="text-sm font-bold text-foreground">Premio en stock</span>
          </div>
          <Badge tone={PRIZE_ELIGIBILITY_TONES[evaluation.status]} size="sm">
            {PRIZE_ELIGIBILITY_LABELS[evaluation.status]}
          </Badge>
        </div>
        {order.premio_solicitado_nombre ? (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-primary-border bg-primary-soft/50 px-3 py-2 text-xs">
            <span className="text-muted font-medium">Premio solicitado</span>
            <span className="font-bold text-primary truncate">{order.premio_solicitado_nombre}</span>
          </div>
        ) : null}
        <p className="text-xs text-muted">
          {evaluation.status === "canjeado"
            ? "El cliente ya canjeó su premio en este pedido."
            : evaluation.status === "elegible" || evaluation.status === "elegible_concesion"
              ? `Pedido elegible para ${formatNumber(evaluation.remainingPrizes)} premio(s) en stock.`
              : `Pedido marcado con opción a premio (${formatNumber(evaluation.netUnits)} unid. netas).`}
        </p>
      </Card>
    );
  }

  async function handleConfirmRevokeRedemption() {
    if (!revokeTarget || !revokeReason.trim()) return;
    setActionError(null);
    try {
      await onRevokeRedemption(revokeTarget.id, revokeReason.trim());
      setRevokeTarget(null);
      setRevokeReason("");
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "No se pudo anular el canje.");
    }
  }

  async function handleConfirmRevokeConcession() {
    if (!revokeConcessionReason.trim()) return;
    setActionError(null);
    try {
      await onRevokeConcession(revokeConcessionReason.trim());
      setRevokeConcessionOpen(false);
      setRevokeConcessionReason("");
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "No se pudo revocar la concesión.");
    }
  }

  async function handleConfirmToggleMode() {
    setActionError(null);
    const nextEnabled = !order.con_premio;
    let chosenPrize: { id: string; nombre: string } | null = null;
    if (nextEnabled && activePrizes.length > 0) {
      const found = activePrizes.find((p) => p.id === selectedRefPrizeId);
      if (!found) {
        setActionError("Selecciona el premio de referencia a entregar.");
        return;
      }
      chosenPrize = { id: found.id, nombre: found.nombre };
    }
    try {
      await onTogglePrizeMode(nextEnabled, toggleReason.trim() || undefined, chosenPrize);
      setToggleConfirmOpen(false);
      setToggleReason("");
      setPrizeSearch("");
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "No se pudo cambiar la modalidad.");
    }
  }

  const canShowToggleSwitch =
    canToggleMode &&
    order.tipo_venta === "credito" &&
    order.estado !== "cancelado" &&
    activeRedemptions.length === 0 &&
    (order.saldo_condonado_usd ?? 0) === 0;

  return (
    <Card className="flex flex-col gap-3.5 p-4 sm:p-5 bg-surface">
      {/* Bloque 1: Encabezado limpio con título, estado y toggle */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
            <Gift className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="flex flex-col gap-1 min-w-0">
            <h2 className="text-sm font-bold text-foreground tracking-tight leading-tight">
              Premio en stock
            </h2>
            <div className="flex items-center gap-1.5 flex-wrap">
              <Badge tone={PRIZE_ELIGIBILITY_TONES[evaluation.status]} size="sm">
                {PRIZE_ELIGIBILITY_LABELS[evaluation.status]}
              </Badge>
              {!order.con_premio ? (
                <span className="text-xs text-muted">Crédito normal</span>
              ) : null}
            </div>
          </div>
        </div>
        {canShowToggleSwitch ? (
          <button
            type="button"
            role="switch"
            aria-checked={Boolean(order.con_premio)}
            aria-label={
              order.con_premio
                ? "Desactivar modalidad con premio"
                : "Activar modalidad con premio"
            }
            disabled={processing}
            onClick={() => {
              setActionError(null);
              setToggleReason("");
              setPrizeSearch("");
              setSelectedRefPrizeId(
                order.premio_solicitado_id ?? activePrizes[0]?.id ?? "",
              );
              setToggleConfirmOpen(true);
            }}
            className={cn(
              "relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors cursor-pointer disabled:opacity-50",
              order.con_premio
                ? "bg-primary border-primary"
                : "bg-surface-muted border-border-strong",
            )}
          >
            <span
              className={cn(
                "inline-block h-5 w-5 rounded-full bg-surface shadow-xs transition-transform",
                order.con_premio ? "translate-x-6" : "translate-x-1",
              )}
            />
          </button>
        ) : null}
      </div>

      {/* Bloque 2: Resumen destacado (Premio solicitado completo + Cupo + Ganancia) */}
      {order.con_premio ? (
        <div className="flex flex-col divide-y divide-border/50 rounded-2xl border border-border/65 bg-surface-muted/30 overflow-hidden text-xs">
          <div className="flex flex-col gap-1 px-3.5 py-3 bg-primary-soft/35">
            <span className="text-xs font-semibold text-muted">Premio solicitado</span>
            <span className="text-sm font-bold text-primary leading-snug break-words">
              {order.premio_solicitado_nombre || "Sin especificar"}
            </span>
          </div>

          <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
            <span className="font-semibold text-muted">Entrega del premio</span>
            <span className="font-bold font-mono tabular-nums text-foreground whitespace-nowrap">
              {formatNumber(evaluation.redeemedCount)}/{formatNumber(evaluation.maxPrizes)} entregado(s)
            </span>
          </div>

          {evaluation.estimatedMarginExchangedUsd > 0 ? (
            <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
              <span className="font-semibold text-muted">Ganancia canjeable</span>
              <span className="font-bold font-mono tabular-nums text-primary whitespace-nowrap">
                {formatRef(evaluation.estimatedMarginExchangedUsd)}
              </span>
            </div>
          ) : null}
        </div>
      ) : null}

      {customer?.concesion_premio_habitual ? (
        <div className="flex items-center gap-2 rounded-xl border border-info-border bg-info-soft px-3 py-2 text-xs font-semibold text-info">
          <Award className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Cliente con indicador de concesión habitual de premios.</span>
        </div>
      ) : null}

      {evaluation.hasOrphanedRedemption ? (
        <div className="flex items-start gap-2 rounded-xl border border-danger-border bg-danger-soft px-3 py-2.5 text-xs text-danger font-semibold">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            Atención: este pedido tiene un premio entregado pero dejó de estar pagado al 100% o perdió elegibilidad. Revisa los cobros o anula la entrega.
          </span>
        </div>
      ) : null}

      {/* Bloque 3: Lista vertical clara de requisitos */}
      {order.con_premio ? (
        <>
          <div className="flex flex-col divide-y divide-border/50 rounded-2xl border border-border/60 bg-surface overflow-hidden text-xs">
            <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
              <span className="inline-flex items-center gap-2 font-semibold text-foreground/85 min-w-0">
                {evaluation.isFullPrice && evaluation.hasNoDiscount ? (
                  <CheckCircle2 className="h-4 w-4 text-success shrink-0" aria-hidden="true" />
                ) : (
                  <XCircle className="h-4 w-4 text-danger shrink-0" aria-hidden="true" />
                )}
                <span>Precio full</span>
              </span>
              <span
                className={cn(
                  "font-bold shrink-0",
                  evaluation.isFullPrice && evaluation.hasNoDiscount ? "text-success" : "text-danger",
                )}
              >
                {evaluation.isFullPrice && evaluation.hasNoDiscount
                  ? "Cumple"
                  : !evaluation.isFullPrice
                    ? "Tarifa menor"
                    : "Con descuento"}
              </span>
            </div>

            <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
              <span className="inline-flex items-center gap-2 font-semibold text-foreground/85 min-w-0">
                {evaluation.isFullyPaid ? (
                  <CheckCircle2 className="h-4 w-4 text-success shrink-0" aria-hidden="true" />
                ) : (
                  <Clock className="h-4 w-4 text-warning shrink-0" aria-hidden="true" />
                )}
                <span>Pago del pedido</span>
              </span>
              <span
                className={cn(
                  "font-bold shrink-0",
                  evaluation.isFullyPaid ? "text-success" : "text-warning",
                )}
              >
                {evaluation.isFullyPaid ? "Pagado 100%" : "Pendiente"}
              </span>
            </div>

            <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
              <span className="inline-flex items-center gap-2 font-semibold text-foreground/85 min-w-0">
                {evaluation.paidWithinCreditWindow || evaluation.isConcession ? (
                  <CheckCircle2 className="h-4 w-4 text-success shrink-0" aria-hidden="true" />
                ) : (
                  <XCircle className="h-4 w-4 text-danger shrink-0" aria-hidden="true" />
                )}
                <span>Plazo de crédito</span>
              </span>
              <span
                className={cn(
                  "font-bold shrink-0",
                  evaluation.paidWithinCreditWindow || evaluation.isConcession
                    ? "text-success"
                    : "text-danger",
                )}
              >
                {evaluation.isConcession
                  ? "Eximido"
                  : evaluation.paidWithinCreditWindow
                    ? "En plazo"
                    : "Fuera de plazo"}
              </span>
            </div>

            <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
              <span className="inline-flex items-center gap-2 font-semibold text-foreground/85 min-w-0">
                {evaluation.hasMinQuantity || evaluation.isConcession ? (
                  <CheckCircle2 className="h-4 w-4 text-success shrink-0" aria-hidden="true" />
                ) : (
                  <XCircle className="h-4 w-4 text-warning shrink-0" aria-hidden="true" />
                )}
                <span>Volumen mínimo</span>
              </span>
              <span className="font-bold font-mono tabular-nums text-foreground shrink-0">
                {formatNumber(evaluation.netUnits)}/{formatNumber(evaluation.minUnitsRequired)} unid.
              </span>
            </div>
          </div>

          {order.premio_concesion ? (
            <div className="flex flex-col gap-1 rounded-xl border border-primary-border bg-primary-soft/60 px-3 py-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-bold text-primary">
                  <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                  Concesión discrecional activa
                </span>
                {canGrantConcession && activeRedemptions.length === 0 ? (
                  <button
                    type="button"
                    onClick={() => setRevokeConcessionOpen(true)}
                    className="text-xs font-bold text-danger underline underline-offset-2 min-h-[44px] px-1 cursor-pointer"
                  >
                    Revocar
                  </button>
                ) : null}
              </div>
              <p className="text-foreground font-medium">{order.premio_concesion_motivo}</p>
              <p className="text-muted">
                Autorizada por {getProfileName(order.premio_concesion_por ?? null)}
                {order.premio_concesion_en ? ` · ${formatDate(order.premio_concesion_en)}` : ""}
              </p>
            </div>
          ) : null}
        </>
      ) : null}

      {/* Active redemptions list */}
      {activeRedemptions.length > 0 ? (
        <div className="flex flex-col gap-2 pt-1 border-t border-border/50">
          <span className="text-xs font-bold uppercase tracking-wider text-muted">
            Premios entregados
          </span>
          {activeRedemptions.map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between gap-2 rounded-xl border border-success-border bg-success-soft/40 px-3 py-2.5"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-sm font-bold text-foreground truncate">
                    {item.cantidad}× {item.premio_nombre}
                  </span>
                  {item.es_concesion ? (
                    <Badge tone="primary" size="sm">
                      Concesión
                    </Badge>
                  ) : null}
                </div>
                <p className="text-xs text-muted mt-0.5">
                  {formatDate(item.fecha_canje)} · Por {getProfileName(item.registrado_por)}
                </p>
              </div>
              {canRevokeRedemption ? (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={processing}
                  onClick={() => {
                    setActionError(null);
                    setRevokeTarget(item);
                  }}
                  className="min-h-[44px] text-danger hover:bg-danger-soft/50 shrink-0"
                >
                  <Undo2 className="h-4 w-4" aria-hidden="true" />
                  Anular
                </Button>
              ) : null}
            </div>
          ))}
        </div>
      ) : null}

      {annulledRedemptions.length > 0 ? (
        <div className="flex flex-col gap-1 text-xs text-muted pt-1 border-t border-border/40">
          <span className="font-bold uppercase tracking-wider text-subtle">Canjes anulados</span>
          {annulledRedemptions.map((item) => (
            <div key={item.id} className="flex items-center justify-between gap-2 opacity-75">
              <span className="line-through">
                {item.cantidad}× {item.premio_nombre}
              </span>
              <span className="truncate">{item.motivo_anulacion}</span>
            </div>
          ))}
        </div>
      ) : null}

      {/* Actions */}
      <div className="flex flex-col gap-2 pt-1">
        {canRedeem && evaluation.canRedeem ? (
          <Button
            type="button"
            variant="success"
            size="lg"
            fullWidth
            disabled={processing}
            onClick={onOpenRedeemModal}
            className="min-h-[44px]"
          >
            <Gift className="h-4.5 w-4.5" aria-hidden="true" />
            Entregar premio
            {evaluation.remainingPrizes > 1
              ? ` (${formatNumber(evaluation.remainingPrizes)})`
              : ""}
          </Button>
        ) : null}

        {canGrantConcession && evaluation.canGrantConcession ? (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            fullWidth
            disabled={processing}
            onClick={onOpenConcessionModal}
            className="min-h-[44px]"
          >
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            Otorgar concesión
          </Button>
        ) : null}
      </div>

      {/* Modal: Anular canje */}
      <Modal
        open={Boolean(revokeTarget)}
        onClose={() => setRevokeTarget(null)}
        title="Anular canje de premio"
      >
        <div className="flex flex-col gap-4">
          <p className="text-sm text-muted">
            Al anular el canje de{" "}
            <strong className="text-foreground">
              {revokeTarget?.cantidad}× {revokeTarget?.premio_nombre}
            </strong>
            , las unidades volverán automáticamente al inventario de premios.
          </p>
          <Field label="Motivo de anulación *" htmlFor="revoke-prize-reason">
            <Textarea
              id="revoke-prize-reason"
              rows={3}
              value={revokeReason}
              onChange={(e) => setRevokeReason(e.target.value)}
              placeholder="Ej. Error de selección de premio o cobro reversado..."
            />
          </Field>
          {actionError ? <p className="text-xs font-semibold text-danger">{actionError}</p> : null}
          <FormActionBar
            submitType="button"
            submitVariant="danger"
            size="md"
            cancelLabel="Cancelar"
            submitLabel="Anular"
            loading={processing}
            disabled={!revokeReason.trim()}
            onCancel={() => setRevokeTarget(null)}
            onSubmit={() => void handleConfirmRevokeRedemption()}
            className="pt-1"
          />
        </div>
      </Modal>

      {/* Modal: Revocar concesión */}
      <Modal
        open={revokeConcessionOpen}
        onClose={() => setRevokeConcessionOpen(false)}
        title="Revocar concesión de premio"
      >
        <div className="flex flex-col gap-4">
          <Field label="Motivo de revocación *" htmlFor="revoke-concession-reason">
            <Textarea
              id="revoke-concession-reason"
              rows={3}
              value={revokeConcessionReason}
              onChange={(e) => setRevokeConcessionReason(e.target.value)}
              placeholder="Indica por qué se revoca la concesión..."
            />
          </Field>
          {actionError ? <p className="text-xs font-semibold text-danger">{actionError}</p> : null}
          <FormActionBar
            submitType="button"
            submitVariant="danger"
            size="md"
            cancelLabel="Cancelar"
            submitLabel="Confirmar"
            loading={processing}
            disabled={!revokeConcessionReason.trim()}
            onCancel={() => setRevokeConcessionOpen(false)}
            onSubmit={() => void handleConfirmRevokeConcession()}
            className="pt-1"
          />
        </div>
      </Modal>

      {/* Drawer: Activar / Desactivar modalidad con premio + Premio de referencia */}
      <SheetDrawer
        open={toggleConfirmOpen}
        onClose={() => setToggleConfirmOpen(false)}
        title={order.con_premio ? "Desactivar opción a premio" : "Activar opción a premio"}
      >
        <div className="flex flex-col gap-4">
          <p className="text-xs sm:text-sm text-muted leading-relaxed">
            {order.con_premio
              ? "Se recalculará la factura al precio crédito normal conservando devoluciones y abonos ya registrados. Si el cliente ya pagó un monto superior al nuevo total, el excedente se acreditará automáticamente a su billetera."
              : "Se recalculará la factura al precio full con opción a premio y se eliminará cualquier descuento manual, conservando devoluciones, mora y abonos ya registrados."}
          </p>

          {!order.con_premio ? (
            <div className="flex flex-col gap-2.5">
              <span className="text-xs font-bold uppercase tracking-wider text-muted">
                Premio de referencia a entregar *
              </span>

              {activePrizes.length > 0 ? (
                <>
                  <div className="relative">
                    <Search
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
                      aria-hidden="true"
                    />
                    <Input
                      value={prizeSearch}
                      onChange={(e) => setPrizeSearch(e.target.value)}
                      placeholder="Buscar premio (ej: Juego de ollas, plancha)…"
                      aria-label="Buscar premio de referencia"
                      className="pl-9 min-h-[44px] text-xs"
                    />
                  </div>

                  <div className="flex flex-col gap-2 max-h-56 overflow-y-auto pr-0.5">
                    {filteredPrizes.length === 0 ? (
                      <p className="rounded-2xl border border-border/60 bg-surface-muted/40 p-3 text-center text-xs text-muted">
                        Ningún premio coincide con tu búsqueda.
                      </p>
                    ) : (
                      filteredPrizes.map((prize) => {
                        const isSelected = selectedRefPrizeId === prize.id;
                        return (
                          <button
                            key={prize.id}
                            type="button"
                            onClick={() => {
                              setSelectedRefPrizeId(prize.id);
                              setActionError(null);
                            }}
                            className={cn(
                              "flex min-h-[48px] w-full items-center justify-between gap-3 rounded-2xl border px-3.5 py-2 text-left transition-all cursor-pointer active:scale-[0.99]",
                              isSelected
                                ? "bg-primary-soft/60 border-primary text-primary ring-2 ring-primary/20"
                                : "bg-surface border-border/70 hover:bg-surface-hover text-foreground",
                            )}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <Gift
                                className={cn(
                                  "h-4 w-4 shrink-0",
                                  isSelected ? "text-primary" : "text-muted",
                                )}
                                aria-hidden="true"
                              />
                              <div className="min-w-0">
                                <p className="text-xs sm:text-sm font-bold truncate">
                                  {prize.nombre}
                                </p>
                                {prize.categoria ? (
                                  <p className="text-xs text-muted truncate">
                                    {prize.categoria}
                                  </p>
                                ) : null}
                              </div>
                            </div>
                            {isSelected ? (
                              <Check className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                            ) : null}
                          </button>
                        );
                      })
                    )}
                  </div>
                </>
              ) : (
                <p className="rounded-2xl border border-warning-border bg-warning-soft/50 p-3 text-xs font-medium text-warning">
                  No hay premios activos en el catálogo. Puedes activarlo y asignar el premio luego desde Catálogo → Premios.
                </p>
              )}
            </div>
          ) : null}

          <Field label="Motivo (opcional)" htmlFor="toggle-prize-mode-reason">
            <Textarea
              id="toggle-prize-mode-reason"
              rows={2}
              value={toggleReason}
              onChange={(e) => setToggleReason(e.target.value)}
              placeholder="Ej. Cliente solicitó juego de ollas o prefirió conservar su ganancia..."
            />
          </Field>

          {actionError ? <p className="text-xs font-semibold text-danger">{actionError}</p> : null}

          <FormActionBar
            submitType="button"
            size="md"
            cancelLabel="Cancelar"
            submitLabel="Confirmar"
            loading={processing}
            disabled={!order.con_premio && activePrizes.length > 0 && !selectedRefPrizeId}
            onCancel={() => setToggleConfirmOpen(false)}
            onSubmit={() => void handleConfirmToggleMode()}
            className="pt-2 border-t border-border/50"
          />
        </div>
      </SheetDrawer>
    </Card>
  );
}
