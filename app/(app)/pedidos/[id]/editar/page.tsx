"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Ban, FileWarning, Save } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { LoadingScreen, Spinner } from "@/components/ui/spinner";
import { buildConfig, type AppConfig } from "@/lib/domain/config";
import { getDataProvider } from "@/lib/data";
import { useCurrencyRef } from "@/lib/hooks/use-currency-ref";
import {
  ESTADO_PEDIDO_LABELS,
  ESTADO_PEDIDO_TONE,
  TIPO_VENTA_LABELS,
} from "@/lib/utils/labels";
import { isTerminalOrder, getShortOrderId } from "@/lib/domain/orders";
import { canEditOrder, canViewOrder } from "@/lib/domain/permissions";
import { useSession } from "@/lib/session/session-provider";
import type { Order, Profile, TipoVenta } from "@/types";
import { calculateOrderTotals } from "@/types";

function toDateInputValue(iso: string): string {
  return iso.slice(0, 10);
}

function addDaysToIso(iso: string, days: number): string {
  const d = new Date(iso);
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + days);
  return d.toISOString();
}

export default function EditarPedidoPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const { user } = useSession();
  const router = useRouter();
  const { formatRef, formatWithEquivalent } = useCurrencyRef();

  const [order, setOrder] = useState<Order | null | undefined>(undefined);
  const [supervisors, setSupervisors] = useState<Profile[]>([]);
  const [promoters, setPromoters] = useState<Profile[]>([]);
  const [config, setConfig] = useState<AppConfig | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const [quantity, setQuantity] = useState("");
  const [unitPrice, setUnitPrice] = useState("");
  const [ivaPct, setIvaPct] = useState("");
  const [discount, setDiscount] = useState("0");
  const [saleType, setSaleType] = useState<TipoVenta>("credito");
  const [supervisorId, setSupervisorId] = useState("");
  const [promoterId, setPromoterId] = useState("");
  const [creditDays, setCreditDays] = useState("15");
  const [orderDate, setOrderDate] = useState("");
  const [dueDate, setDueDate] = useState("");

  const loadData = useCallback(() => {
    const provider = getDataProvider();
    Promise.all([
      provider.listPedidos(),
      provider.listProfiles("supervisor"),
      provider.listProfiles("promotor"),
      provider.getConfig(),
    ]).then(([ordersList, sups, proms, cfgRows]) => {
      const found = ordersList.find((p) => p.id === id) ?? null;
      setOrder(found);
      setSupervisors(sups);
      setPromoters(proms);
      setConfig(buildConfig(cfgRows));
      if (found) {
        setQuantity(String(found.cantidad));
        setUnitPrice(String(found.precio_unitario_usd));
        setIvaPct(String(found.iva_pct));
        setDiscount(String(found.descuento_usd));
        setSaleType(found.tipo_venta);
        setSupervisorId(found.supervisor_id ?? "");
        setPromoterId(found.promotor_id);
        setCreditDays(String(found.dias_credito));
        setOrderDate(toDateInputValue(found.fecha_pedido));
        setDueDate(toDateInputValue(found.fecha_vencimiento));
      }
    });
  }, [id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const totals = useMemo(() => {
    return calculateOrderTotals({
      precioUnitario: Number(unitPrice) || 0,
      cantidad: Number(quantity) || 0,
      descuento: Number(discount) || 0,
      ivaPct: Number(ivaPct) || 0,
      recargoMora: order?.recargo_mora_usd ?? 0,
    });
  }, [unitPrice, quantity, discount, ivaPct, order]);

  const hasChanges = useMemo(() => {
    if (!order) return false;
    return (
      String(order.cantidad) !== quantity ||
      String(order.precio_unitario_usd) !== unitPrice ||
      String(order.iva_pct) !== ivaPct ||
      String(order.descuento_usd) !== discount ||
      order.tipo_venta !== saleType ||
      (order.supervisor_id ?? "") !== supervisorId ||
      order.promotor_id !== promoterId ||
      String(order.dias_credito) !== creditDays ||
      toDateInputValue(order.fecha_pedido) !== orderDate ||
      toDateInputValue(order.fecha_vencimiento) !== dueDate
    );
  }, [
    order,
    quantity,
    unitPrice,
    ivaPct,
    discount,
    saleType,
    supervisorId,
    promoterId,
    creditDays,
    orderDate,
    dueDate,
  ]);

  if (!user) return <LoadingScreen />;
  if (order === undefined) return <LoadingScreen label="Cargando pedido…" />;

  if (order === null) {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader title="Editar pedido" />
        <EmptyState
          icon={FileWarning}
          title="Pedido no encontrado"
          description="Es posible que se haya eliminado o que el enlace sea incorrecto."
          action={<Button onClick={() => router.push("/pedidos")}>Volver a pedidos</Button>}
        />
      </div>
    );
  }

  const isTerminal = isTerminalOrder(order.estado);
  const isManagement = user.role === "owner" || user.role === "admin";

  if (!canViewOrder(user.role, user.id, order)) {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader title="Editar pedido" />
        <EmptyState
          icon={Ban}
          title="No puedes editar este pedido"
          description="Este pedido no forma parte de tu cartera."
          action={<Button onClick={() => router.push("/pedidos")}>Volver a pedidos</Button>}
        />
      </div>
    );
  }

  if (!canEditOrder(user.role, user.id, order) || isTerminal || !config) {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader title="Editar pedido" subtitle={getShortOrderId(order.id)} />
        <EmptyState
          icon={Ban}
          title={isTerminal ? "Este pedido ya no se puede editar" : "No puedes editar este pedido"}
          description={
            isTerminal
              ? "Los pedidos rechazados, cancelados o saldados quedan cerrados. Si necesitas corregir algo, consulta a supervisión."
              : "Solo el personal con supervisión o el promotor dueño del pedido pueden editarlo."
          }
          action={<Button onClick={() => router.push(`/pedidos/${id}`)}>Ver el pedido</Button>}
        />
      </div>
    );
  }

  async function handleSave() {
    const nextErrors: Record<string, string> = {};

    if (isManagement && !promoterId) {
      nextErrors.captador = "Elige quién captó el pedido.";
    }

    const parsedQty = Number(quantity);
    if (!quantity.trim() || !Number.isInteger(parsedQty) || parsedQty <= 0) {
      nextErrors.cantidad = "Escribe una cantidad de unidades (número entero mayor a 0).";
    }
    const parsedPrice = Number(unitPrice);
    if (!unitPrice.trim() || Number.isNaN(parsedPrice) || parsedPrice < 0) {
      nextErrors.precio = "El precio unitario debe ser un número igual o mayor a 0.";
    }
    const parsedDays = Number(creditDays);
    if (
      saleType === "credito" &&
      (!creditDays.trim() || !Number.isInteger(parsedDays) || parsedDays <= 0)
    ) {
      nextErrors.diasCredito = "El plazo debe ser un número de días mayor a 0.";
    }
    const parsedDiscount = Number(discount);
    if (Number.isNaN(parsedDiscount) || parsedDiscount < 0) {
      nextErrors.descuento = "El descuento debe ser 0 o mayor.";
    }
    if (!orderDate) nextErrors.fechaPedido = "Indica la fecha del pedido.";
    if (!dueDate) nextErrors.fechaVencimiento = "Indica la fecha de vencimiento.";
    if (orderDate && dueDate && dueDate < orderDate) {
      nextErrors.fechaVencimiento = "El vencimiento no puede ser antes de la fecha del pedido.";
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      await getDataProvider().updatePedido(id, {
        cantidad: parsedQty,
        precio_unitario_usd: parsedPrice,
        iva_pct: Number(ivaPct) || 0,
        descuento_usd: parsedDiscount,
        tipo_venta: saleType,
        supervisor_id: supervisorId || null,
        ...(isManagement ? { promotor_id: promoterId } : {}),
        dias_credito: parsedDays,
        fecha_pedido: new Date(`${orderDate}T12:00:00`).toISOString(),
        fecha_vencimiento: new Date(`${dueDate}T12:00:00`).toISOString(),
      });
      router.push(`/pedidos/${id}`);
    } finally {
      setSubmitting(false);
    }
  }

  function handleChangeCreditDays(value: string) {
    setCreditDays(value);
    const days = Number(value);
    if (Number.isInteger(days) && days > 0 && order) {
      const base = order.fecha_entrega ?? `${orderDate}T12:00:00`;
      setDueDate(toDateInputValue(addDaysToIso(base, days)));
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Editar pedido"
        subtitle={order.producto}
        action={<Badge tone={ESTADO_PEDIDO_TONE[order.estado]}>{ESTADO_PEDIDO_LABELS[order.estado]}</Badge>}
      />

      <p className="rounded-xl bg-surface-muted p-3 text-sm text-muted">
        Corrige los datos equivocados y guarda. Los totales se recalculan automáticamente.
      </p>

      <Card className="flex flex-col gap-4 p-4">
        <h2 className="text-lg font-semibold text-foreground">Venta</h2>

        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Cantidad de unidades" htmlFor="cantidad" required error={errors.cantidad}>
            <Input
              id="cantidad"
              inputMode="numeric"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              placeholder="Ej: 10"
            />
          </Field>

          <Field label="Precio unitario (USD)" htmlFor="precio" required error={errors.precio}>
            <Input
              id="precio"
              inputMode="decimal"
              value={unitPrice}
              onChange={(e) => setUnitPrice(e.target.value)}
            />
          </Field>

          <div className="md:col-span-2">
            <p className="mb-2 text-sm font-medium text-foreground">Tipo de venta</p>
            <div className="grid grid-cols-2 gap-2">
              {(["credito", "contado"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setSaleType(t)}
                  aria-pressed={saleType === t}
                  className={
                    saleType === t
                      ? "min-h-11 rounded-2xl bg-primary-soft px-3 text-sm font-semibold text-primary"
                      : "min-h-11 rounded-2xl bg-surface-muted px-3 text-sm font-medium text-muted hover:bg-border/70"
                  }
                >
                  {TIPO_VENTA_LABELS[t]}
                </button>
              ))}
            </div>
          </div>

          <Field label="IVA (%)" htmlFor="iva" hint="El precio ya incluye el IVA. Pon 0 para exonerar.">
            <Input
              id="iva"
              inputMode="decimal"
              value={ivaPct}
              onChange={(e) => setIvaPct(e.target.value)}
            />
          </Field>

          <Field label="Descuento (USD)" htmlFor="descuento" error={errors.descuento}>
            <Input
              id="descuento"
              inputMode="decimal"
              value={discount}
              onChange={(e) => setDiscount(e.target.value)}
            />
          </Field>

          {isManagement ? (
            <Field
              label="Captado por"
              htmlFor="captador"
              required
              error={errors.captador}
              hint="Promotor responsable de la venta."
            >
              <Select
                id="captador"
                value={promoterId}
                onChange={(e) => setPromoterId(e.target.value)}
              >
                <option value="">Selecciona quién captó</option>
                {promoters.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </Select>
            </Field>
          ) : null}

          <Field label="Supervisor" htmlFor="supervisor">
            <Select
              id="supervisor"
              value={supervisorId}
              onChange={(e) => setSupervisorId(e.target.value)}
            >
              <option value="">Sin asignar</option>
              {supervisors.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          </Field>
        </div>
      </Card>

      <Card className="flex flex-col gap-4 p-4">
        <h2 className="text-lg font-semibold text-foreground">Fechas y plazo</h2>

        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Fecha del pedido" htmlFor="fecha-pedido" required error={errors.fechaPedido}>
            <Input
              id="fecha-pedido"
              type="date"
              value={orderDate}
              onChange={(e) => setOrderDate(e.target.value)}
            />
          </Field>

          <Field
            label="Fecha de vencimiento"
            htmlFor="fecha-vencimiento"
            required
            error={errors.fechaVencimiento}
          >
            <Input
              id="fecha-vencimiento"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
            />
          </Field>

          {saleType === "credito" ? (
            <Field
              label="Plazo de crédito (días)"
              htmlFor="dias"
              error={errors.diasCredito}
              hint="Al cambiarlo se ajusta la fecha de vencimiento."
            >
              <Input
                id="dias"
                inputMode="numeric"
                value={creditDays}
                onChange={(e) => handleChangeCreditDays(e.target.value)}
              />
            </Field>
          ) : null}
        </div>
      </Card>

      <Card className="flex flex-col gap-2 p-4">
        <h2 className="text-lg font-semibold text-foreground">Resumen</h2>
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted">Subtotal</span>
          <span className="font-medium text-foreground">{formatRef(totals.subtotal)}</span>
        </div>
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted">Descuento</span>
          <span className="font-medium text-foreground">− {formatRef(Number(discount) || 0)}</span>
        </div>
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted">IVA incluido ({Number(ivaPct) || 0}%)</span>
          <span className="font-medium text-foreground">{formatRef(totals.iva)}</span>
        </div>
        <div className="flex items-center justify-between pt-1">
          <span className="text-base font-semibold text-foreground">Total</span>
          <div className="flex items-baseline gap-1.5 text-right">
            <span className="text-lg font-bold text-foreground">
              {formatWithEquivalent(totals.total).principal}
            </span>
            <span className="text-xs text-muted font-medium">
              {formatWithEquivalent(totals.total).ves}
            </span>
          </div>
        </div>
        {order.monto_pagado_usd > 0 ? (
          <p className="text-xs text-muted">
            Ya se han pagado {formatRef(order.monto_pagado_usd)} de este pedido.
          </p>
        ) : null}
      </Card>

      <div className="flex gap-3">
        <Button
          variant="secondary"
          size="lg"
          onClick={() => router.push(`/pedidos/${id}`)}
          disabled={submitting}
          className="flex-1"
        >
          Cancelar
        </Button>
        <Button size="lg" onClick={handleSave} disabled={submitting || !hasChanges} className="flex-[2]">
          {submitting ? <Spinner className="h-5 w-5" /> : null}
          <Save className="h-4 w-4" aria-hidden />
          Guardar cambios
        </Button>
      </div>
    </div>
  );
}
