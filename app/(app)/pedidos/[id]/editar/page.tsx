"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useParams, useRouter } from "next/navigation";
import { Ban, Calendar, ChevronDown, Edit2, FileWarning, Package, X } from "lucide-react";
import { OrderConditionChips } from "@/components/orders/order-condition-chips";
import { OrderLiveTotals } from "@/components/orders/order-live-totals";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CapsuleToggle } from "@/components/ui/capsule-toggle";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { FormActionBar } from "@/components/ui/form-action-bar";
import { InlineCalendar } from "@/components/ui/inline-calendar";
import { PageHeader } from "@/components/ui/page-header";
import {
  SearchableListPopover,
  type SearchableOption,
} from "@/components/ui/searchable-list-popover";
import { LoadingScreen } from "@/components/ui/spinner";
import { getDataProvider } from "@/lib/data";
import { buildAppConfig, type AppConfig } from "@/lib/domain/config";
import { formatOrderNumber, isTerminalOrder } from "@/lib/domain/orders";
import { canEditOrder, canViewOrder } from "@/lib/domain/permissions";
import { useCurrencyRef } from "@/lib/hooks/use-currency-ref";
import { useSession } from "@/lib/session/session-provider";
import { cn } from "@/lib/utils/cn";
import { formatDate, formatNumber } from "@/lib/utils/format";
import {
  ESTADO_PEDIDO_LABELS,
  ESTADO_PEDIDO_TONE,
  TIPO_VENTA_LABELS,
} from "@/lib/utils/labels";
import type { Order, Prize, PrizeRedemption, Product, Profile, TipoVenta } from "@/types";
import { calculateOrderTotals, hasAtMostDecimals, roundUnitPrice } from "@/types";

const OrderLineEditorSheet = dynamic(
  () =>
    import("@/components/orders/order-line-editor-sheet").then(
      (m) => m.OrderLineEditorSheet,
    ),
  { ssr: false },
);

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
  const [products, setProducts] = useState<Product[]>([]);
  const [prizes, setPrizes] = useState<Prize[]>([]);
  const [activeRedemptions, setActiveRedemptions] = useState<PrizeRedemption[]>([]);
  const [supervisors, setSupervisors] = useState<Profile[]>([]);
  const [capturers, setCapturers] = useState<Profile[]>([]);
  const [config, setConfig] = useState<AppConfig | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const [productId, setProductId] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [unitPrice, setUnitPrice] = useState("0");
  const [ivaPct, setIvaPct] = useState("16");
  const [discount, setDiscount] = useState("0");
  const [saleType, setSaleType] = useState<TipoVenta>("credito");
  const [conPremio, setConPremio] = useState(false);
  const [requestedPrizeId, setRequestedPrizeId] = useState<string | null>(null);
  const [requestedPrizeName, setRequestedPrizeName] = useState<string | null>(null);
  const [supervisorId, setSupervisorId] = useState("");
  const [promoterId, setPromoterId] = useState("");
  const [creditDays, setCreditDays] = useState("15");
  const [orderDate, setOrderDate] = useState("");
  const [dueDate, setDueDate] = useState("");

  const [lineEditorOpen, setLineEditorOpen] = useState(false);
  const [activePopover, setActivePopover] = useState<
    "captador" | "supervisor" | "fecha_pedido" | "fecha_vencimiento" | null
  >(null);
  const [capturerSearch, setCapturerSearch] = useState("");
  const [supervisorSearch, setSupervisorSearch] = useState("");
  const capturerBoxRef = useRef<HTMLDivElement>(null);
  const supervisorBoxRef = useRef<HTMLDivElement>(null);
  const orderDateBoxRef = useRef<HTMLDivElement>(null);
  const dueDateBoxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!activePopover) return;
    const handleOutside = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node;
      if (
        activePopover === "captador" &&
        capturerBoxRef.current &&
        !capturerBoxRef.current.contains(target)
      ) {
        setActivePopover(null);
      }
      if (
        activePopover === "supervisor" &&
        supervisorBoxRef.current &&
        !supervisorBoxRef.current.contains(target)
      ) {
        setActivePopover(null);
      }
      if (
        activePopover === "fecha_pedido" &&
        orderDateBoxRef.current &&
        !orderDateBoxRef.current.contains(target)
      ) {
        setActivePopover(null);
      }
      if (
        activePopover === "fecha_vencimiento" &&
        dueDateBoxRef.current &&
        !dueDateBoxRef.current.contains(target)
      ) {
        setActivePopover(null);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setActivePopover(null);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("touchstart", handleOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("touchstart", handleOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [activePopover]);

  const loadData = useCallback(() => {
    const provider = getDataProvider();
    Promise.all([
      provider.listPedidos(),
      provider.listProductos(),
      provider.listPremios().catch(() => [] as Prize[]),
      provider.listProfiles("supervisor"),
      provider.listProfiles("promotor"),
      provider.getConfig(),
      provider.listCanjesPremios(id).catch(() => [] as PrizeRedemption[]),
    ]).then(([ordersList, productsList, prizesList, sups, proms, cfgRows, redemptions]) => {
      const found = ordersList.find((p) => p.id === id) ?? null;
      const activeProds = productsList.filter((p) => p.activo);
      const mergedCapturers = [...proms, ...sups].filter(
        (p, idx, arr) => arr.findIndex((item) => item.id === p.id) === idx,
      );

      setOrder(found);
      setProducts(activeProds.length > 0 ? activeProds : productsList);
      setPrizes(prizesList.filter((pr) => pr.activo && pr.deleted_at === null));
      setActiveRedemptions(
        redemptions.filter((r) => r.anulado_at === null && r.deleted_at === null),
      );
      setSupervisors(sups);
      setCapturers(mergedCapturers);
      setConfig(buildAppConfig(cfgRows));

      if (found) {
        const matchedProduct =
          productsList.find((p) => p.id === found.items?.[0]?.producto_id) ??
          productsList.find(
            (p) => p.nombre.toLowerCase() === found.producto.toLowerCase(),
          ) ??
          activeProds[0];
        setProductId(matchedProduct?.id ?? "");
        setQuantity(String(found.cantidad));
        setUnitPrice(String(found.precio_unitario_usd));
        setIvaPct(String(found.iva_pct));
        setDiscount(String(found.descuento_usd));
        setSaleType(found.tipo_venta);
        setConPremio(Boolean(found.con_premio));
        setRequestedPrizeId(found.premio_solicitado_id ?? null);
        setRequestedPrizeName(found.premio_solicitado_nombre ?? null);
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

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === productId),
    [products, productId],
  );

  const capturerOptions = useMemo<SearchableOption[]>(
    () =>
      [...capturers]
        .sort((a, b) => a.name.localeCompare(b.name, "es", { sensitivity: "base" }))
        .map((p) => ({ id: p.id, label: p.name })),
    [capturers],
  );

  const supervisorOptions = useMemo<SearchableOption[]>(
    () => [
      { id: "", label: "Sin asignar" },
      ...[...supervisors]
        .sort((a, b) => a.name.localeCompare(b.name, "es", { sensitivity: "base" }))
        .map((s) => ({ id: s.id, label: s.name })),
    ],
    [supervisors],
  );

  const parsedQty = Number(quantity) || 0;
  const parsedPrice = Number(unitPrice.replace(",", ".")) || 0;

  const totals = useMemo(() => {
    return calculateOrderTotals({
      precioUnitario: parsedPrice,
      cantidad: parsedQty,
      descuento: Number(discount) || 0,
      ivaPct: Number(ivaPct) || 0,
      recargoMora: order?.recargo_mora_usd ?? 0,
    });
  }, [parsedPrice, parsedQty, discount, ivaPct, order]);

  const hasChanges = useMemo(() => {
    if (!order) return false;
    const currentProductName = selectedProduct?.nombre ?? order.producto;
    return (
      currentProductName !== order.producto ||
      String(order.cantidad) !== quantity ||
      String(order.precio_unitario_usd) !== unitPrice ||
      String(order.iva_pct) !== ivaPct ||
      String(order.descuento_usd) !== discount ||
      order.tipo_venta !== saleType ||
      Boolean(order.con_premio) !== conPremio ||
      (order.premio_solicitado_id ?? null) !== requestedPrizeId ||
      (order.supervisor_id ?? "") !== supervisorId ||
      order.promotor_id !== promoterId ||
      String(order.dias_credito) !== creditDays ||
      toDateInputValue(order.fecha_pedido) !== orderDate ||
      toDateInputValue(order.fecha_vencimiento) !== dueDate
    );
  }, [
    order,
    selectedProduct,
    quantity,
    unitPrice,
    ivaPct,
    discount,
    saleType,
    conPremio,
    requestedPrizeId,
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
  const canEditPrice = isManagement || user.role === "supervisor";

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
        <PageHeader title="Editar pedido" subtitle={`Pedido ${formatOrderNumber(order)}`} />
        <EmptyState
          icon={Ban}
          title={
            isTerminal
              ? "Este pedido ya no se puede editar"
              : "No puedes editar este pedido"
          }
          description={
            isTerminal
              ? "Los pedidos rechazados, cancelados o saldados quedan cerrados. Si necesitas corregir algo, consulta a supervisión."
              : "Solo el personal con supervisión o el promotor dueño del pedido pueden editarlo."
          }
          action={
            <Button onClick={() => router.push(`/pedidos/${id}`)}>Ver el pedido</Button>
          }
        />
      </div>
    );
  }

  function handleChangeCreditDays(value: string) {
    setCreditDays(value);
    const days = Number(value);
    if (Number.isInteger(days) && days > 0 && order) {
      const base = order.fecha_entrega ?? `${orderDate}T12:00:00`;
      setDueDate(toDateInputValue(addDaysToIso(base, days)));
    }
  }

  function handleChangeSaleType(nextType: TipoVenta) {
    setSaleType(nextType);
    if (nextType !== "credito" && conPremio) {
      setConPremio(false);
      setRequestedPrizeId(null);
      setRequestedPrizeName(null);
    }
  }

  function handleSelectPrize(prize: { id: string; nombre: string } | null) {
    if (!prize || saleType !== "credito") {
      setConPremio(false);
      setRequestedPrizeId(null);
      setRequestedPrizeName(null);
      setErrors((prev) => {
        if (!prev.premio) return prev;
        const next = { ...prev };
        delete next.premio;
        return next;
      });
      return;
    }
    setConPremio(true);
    setRequestedPrizeId(prize.id);
    setRequestedPrizeName(prize.nombre);
    setDiscount("0");
    setErrors((prev) => {
      if (!prev.premio) return prev;
      const next = { ...prev };
      delete next.premio;
      return next;
    });
  }

  async function handleSave() {
    const nextErrors: Record<string, string> = {};

    if (isManagement && !promoterId) {
      nextErrors.captador = "Elige quién captó el pedido.";
    }

    const qtyValue = Number(quantity);
    if (!quantity.trim() || !Number.isInteger(qtyValue) || qtyValue <= 0) {
      nextErrors.cantidad =
        "Escribe una cantidad de unidades (número entero mayor a 0).";
    }
    const priceValue = Number(unitPrice.trim().replace(",", "."));
    if (!unitPrice.trim() || Number.isNaN(priceValue) || priceValue < 0) {
      nextErrors.precio = "El precio unitario debe ser un número igual o mayor a 0.";
    } else if (!hasAtMostDecimals(unitPrice, 4)) {
      nextErrors.precio = "El precio unitario puede tener hasta 4 decimales.";
    }
    const daysValue = Number(creditDays);
    if (
      saleType === "credito" &&
      (!creditDays.trim() || !Number.isInteger(daysValue) || daysValue <= 0)
    ) {
      nextErrors.diasCredito = "El plazo debe ser un número de días mayor a 0.";
    }
    const discountValue = Number(discount);
    if (Number.isNaN(discountValue) || discountValue < 0) {
      nextErrors.descuento = "El descuento debe ser 0 o mayor.";
    }
    if (!orderDate) nextErrors.fechaPedido = "Indica la fecha del pedido.";
    if (!dueDate) nextErrors.fechaVencimiento = "Indica la fecha de vencimiento.";
    if (orderDate && dueDate && dueDate < orderDate) {
      nextErrors.fechaVencimiento =
        "El vencimiento no puede ser antes de la fecha del pedido.";
    }
    if (activeRedemptions.length > 0 && saleType !== "credito") {
      nextErrors.cantidad =
        "No puedes cambiar a contado un pedido con un canje de premio activo.";
    }
    if (conPremio && activeRedemptions.length > 0 && discountValue > 0) {
      nextErrors.descuento =
        "No puedes aplicar descuento a un pedido con canje de premio activo.";
    }
    if (saleType === "credito" && conPremio && !requestedPrizeId) {
      nextErrors.premio = "Selecciona el premio que solicita el cliente.";
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      await getDataProvider().updatePedido(id, {
        ...(selectedProduct ? { producto: selectedProduct.nombre } : {}),
        cantidad: qtyValue,
        precio_unitario_usd: roundUnitPrice(priceValue),
        iva_pct: Number(ivaPct) || 0,
        descuento_usd: conPremio ? 0 : discountValue,
        tipo_venta: saleType,
        con_premio: saleType === "credito" ? conPremio : false,
        premio_solicitado_id: saleType === "credito" && conPremio ? requestedPrizeId : null,
        premio_solicitado_nombre: saleType === "credito" && conPremio ? requestedPrizeName : null,
        supervisor_id: supervisorId || null,
        ...(isManagement ? { promotor_id: promoterId } : {}),
        dias_credito: daysValue,
        fecha_pedido: new Date(`${orderDate}T12:00:00`).toISOString(),
        fecha_vencimiento: new Date(`${dueDate}T12:00:00`).toISOString(),
      });
      router.push(`/pedidos/${id}`);
    } finally {
      setSubmitting(false);
    }
  }

  const displayProductName = selectedProduct?.nombre ?? order.producto;
  const lineFormatted = formatWithEquivalent(parsedQty * parsedPrice);
  const selectedCapturerName =
    capturers.find((p) => p.id === promoterId)?.name ?? "Selecciona quién captó";
  const selectedSupervisorName =
    supervisors.find((s) => s.id === supervisorId)?.name ?? "Sin asignar";

  return (
    <div className="flex flex-col gap-4 pb-24">
      <PageHeader
        title="Editar pedido"
        subtitle={`Pedido ${formatOrderNumber(order)}`}
        action={
          <Badge tone={ESTADO_PEDIDO_TONE[order.estado]}>
            {ESTADO_PEDIDO_LABELS[order.estado]}
          </Badge>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="flex flex-col gap-4 lg:col-span-7">
          {/* 1. Venta y producto — Toggle ligero ancho completo + lista vertical de 3 filas */}
          <Card className="flex flex-col gap-3.5 p-4 sm:p-5">
            <h2 className="text-xs font-bold uppercase tracking-wider text-muted">
              1. Venta y producto
            </h2>

            <div className="flex w-full justify-center">
              <CapsuleToggle
                size="xs"
                fullWidth
                ariaLabel="Tipo de venta"
                options={[
                  { value: "credito", label: TIPO_VENTA_LABELS.credito },
                  { value: "contado", label: TIPO_VENTA_LABELS.contado },
                ]}
                value={saleType}
                onChange={(val) => handleChangeSaleType(val as TipoVenta)}
                className="w-full"
              />
            </div>

            <button
              type="button"
              onClick={() => setLineEditorOpen(true)}
              aria-label={`Editar producto ${displayProductName}`}
              className={cn(
                "flex w-full flex-col gap-2.5 rounded-2xl border border-border/70 bg-surface-muted/30 p-3 text-left transition-all cursor-pointer hover:border-primary/50 hover:bg-surface-muted/50 active:scale-[0.99]",
                (errors.cantidad || errors.precio) && "border-danger bg-danger-soft/20",
              )}
            >
              <div className="flex items-start justify-between gap-2.5 min-w-0">
                <div className="flex items-start gap-2.5 min-w-0 flex-1">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary-soft/75 text-primary mt-0.5">
                    <Package className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="text-sm font-bold text-foreground leading-snug break-words pt-1">
                    {displayProductName}
                  </span>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full border border-border/70 bg-surface px-2.5 py-1 text-xs font-semibold text-primary shrink-0">
                  <Edit2 className="h-3 w-3" aria-hidden="true" />
                  Editar
                </span>
              </div>

              <div className="flex flex-col divide-y divide-border/50 rounded-xl border border-border/50 bg-surface overflow-hidden">
                <div className="flex items-center justify-between gap-3 px-3 py-2">
                  <span className="text-xs font-semibold text-muted">Unidades</span>
                  <span className="text-sm font-bold font-mono tabular-nums text-foreground">
                    {formatNumber(parsedQty)}{" "}
                    {parsedQty === 1 ? "unidad" : "unidades"}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-3 px-3 py-2">
                  <span className="text-xs font-semibold text-muted">Precio unitario</span>
                  <span className="text-sm font-bold font-mono tabular-nums text-foreground">
                    {formatRef(parsedPrice, 4)}
                  </span>
                </div>

                <div className="flex items-start justify-between gap-3 px-3 py-2.5">
                  <span className="text-xs font-semibold text-muted pt-0.5">Subtotal</span>
                  <div className="flex flex-col items-end text-right gap-0.5">
                    <span className="text-base font-extrabold font-mono tabular-nums text-foreground leading-tight">
                      {lineFormatted.principal}
                    </span>
                    {lineFormatted.ves ? (
                      <span className="text-xs font-medium font-mono tabular-nums text-muted">
                        {lineFormatted.ves}
                      </span>
                    ) : null}
                  </div>
                </div>
              </div>

              {errors.cantidad || errors.precio ? (
                <span className="text-xs font-semibold text-danger px-1">
                  {errors.cantidad || errors.precio}
                </span>
              ) : null}
            </button>
          </Card>

          {/* 2. Condiciones comerciales — Mini-tarjetas compactas de valor */}
          <Card className="flex flex-col gap-3 p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-muted">
                2. Condiciones comerciales
              </h2>
              <span className="text-xs text-muted">Toca para cambiar</span>
            </div>

            <OrderConditionChips
              ivaPct={ivaPct}
              onIvaChange={setIvaPct}
              creditDays={creditDays}
              onCreditDaysChange={handleChangeCreditDays}
              discount={discount}
              onDiscountChange={setDiscount}
              isCredit={saleType === "credito"}
              conPremio={conPremio}
              prizes={prizes}
              selectedPrizeId={requestedPrizeId}
              selectedPrizeName={requestedPrizeName}
              onSelectPrize={
                activeRedemptions.length > 0 ? undefined : handleSelectPrize
              }
              errors={{
                ivaPct: errors.ivaPct,
                diasCredito: errors.diasCredito,
                descuento: errors.descuento,
                premio: errors.premio,
              }}
            />
          </Card>

          {/* 3. Fechas y atribución — Popovers buscables homogenizados */}
          <Card className="flex flex-col gap-3.5 p-4 sm:p-5">
            <h2 className="text-xs font-bold uppercase tracking-wider text-muted">
              3. Fechas y atribución
            </h2>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field
                label="Fecha del pedido"
                htmlFor="fecha-pedido-trigger"
                required
                error={errors.fechaPedido}
              >
                <div ref={orderDateBoxRef} className="relative w-full">
                  <button
                    id="fecha-pedido-trigger"
                    type="button"
                    aria-expanded={activePopover === "fecha_pedido"}
                    aria-haspopup="dialog"
                    onClick={() =>
                      setActivePopover((prev) =>
                        prev === "fecha_pedido" ? null : "fecha_pedido",
                      )
                    }
                    className={cn(
                      "flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer text-left",
                      activePopover === "fecha_pedido"
                        ? "border-primary bg-primary/5 text-primary shadow-2xs"
                        : "border-border/80 bg-surface text-foreground hover:bg-surface-muted/50",
                      errors.fechaPedido && "border-danger text-danger",
                    )}
                  >
                    <span className="inline-flex items-center gap-2 min-w-0">
                      <Calendar className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
                      <span className="font-mono tabular-nums truncate">
                        {orderDate ? formatDate(orderDate) : "Seleccionar fecha"}
                      </span>
                    </span>
                    <ChevronDown
                      className={cn(
                        "h-4 w-4 shrink-0 text-muted transition-transform duration-150",
                        activePopover === "fecha_pedido" && "rotate-180 text-primary",
                      )}
                      aria-hidden="true"
                    />
                  </button>

                  {activePopover === "fecha_pedido" ? (
                    <div className="absolute left-0 top-full mt-2 z-40 w-[296px] max-w-full rounded-2xl border border-border bg-surface p-3 shadow-popover text-xs text-foreground animate-in fade-in slide-in-from-top-1 duration-150">
                      <div className="flex items-center justify-between pb-2 mb-2 border-b border-border/50">
                        <span className="font-bold text-foreground">Fecha del pedido</span>
                        <button
                          type="button"
                          onClick={() => setActivePopover(null)}
                          aria-label="Cerrar calendario"
                          className="flex h-7 w-7 items-center justify-center rounded-full text-muted hover:text-foreground hover:bg-surface-muted transition-colors cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                      <InlineCalendar
                        value={orderDate}
                        onSelectDate={(selectedIso) => {
                          setOrderDate(selectedIso);
                          setActivePopover(null);
                        }}
                      />
                    </div>
                  ) : null}
                </div>
              </Field>

              <Field
                label="Fecha de vencimiento"
                htmlFor="fecha-vencimiento-trigger"
                required
                error={errors.fechaVencimiento}
              >
                <div ref={dueDateBoxRef} className="relative w-full">
                  <button
                    id="fecha-vencimiento-trigger"
                    type="button"
                    aria-expanded={activePopover === "fecha_vencimiento"}
                    aria-haspopup="dialog"
                    onClick={() =>
                      setActivePopover((prev) =>
                        prev === "fecha_vencimiento" ? null : "fecha_vencimiento",
                      )
                    }
                    className={cn(
                      "flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer text-left",
                      activePopover === "fecha_vencimiento"
                        ? "border-primary bg-primary/5 text-primary shadow-2xs"
                        : "border-border/80 bg-surface text-foreground hover:bg-surface-muted/50",
                      errors.fechaVencimiento && "border-danger text-danger",
                    )}
                  >
                    <span className="inline-flex items-center gap-2 min-w-0">
                      <Calendar className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
                      <span className="font-mono tabular-nums truncate">
                        {dueDate ? formatDate(dueDate) : "Seleccionar fecha"}
                      </span>
                    </span>
                    <ChevronDown
                      className={cn(
                        "h-4 w-4 shrink-0 text-muted transition-transform duration-150",
                        activePopover === "fecha_vencimiento" && "rotate-180 text-primary",
                      )}
                      aria-hidden="true"
                    />
                  </button>

                  {activePopover === "fecha_vencimiento" ? (
                    <div className="absolute right-0 sm:left-0 top-full mt-2 z-40 w-[296px] max-w-full rounded-2xl border border-border bg-surface p-3 shadow-popover text-xs text-foreground animate-in fade-in slide-in-from-top-1 duration-150">
                      <div className="flex items-center justify-between pb-2 mb-2 border-b border-border/50">
                        <span className="font-bold text-foreground">Fecha de vencimiento</span>
                        <button
                          type="button"
                          onClick={() => setActivePopover(null)}
                          aria-label="Cerrar calendario"
                          className="flex h-7 w-7 items-center justify-center rounded-full text-muted hover:text-foreground hover:bg-surface-muted transition-colors cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                      <InlineCalendar
                        value={dueDate}
                        onSelectDate={(selectedIso) => {
                          setDueDate(selectedIso);
                          setActivePopover(null);
                        }}
                      />
                    </div>
                  ) : null}
                </div>
              </Field>

              {isManagement ? (
                <Field
                  label="Captado por"
                  htmlFor="captador-trigger"
                  required
                  error={errors.captador}
                >
                  <div ref={capturerBoxRef} className="relative w-full">
                    <button
                      id="captador-trigger"
                      type="button"
                      aria-expanded={activePopover === "captador"}
                      aria-haspopup="listbox"
                      onClick={() => {
                        setCapturerSearch("");
                        setActivePopover((prev) =>
                          prev === "captador" ? null : "captador",
                        );
                      }}
                      className={cn(
                        "flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer text-left",
                        activePopover === "captador"
                          ? "border-primary bg-primary/5 text-primary shadow-2xs"
                          : "border-border/80 bg-surface text-foreground hover:bg-surface-muted/50",
                        errors.captador && "border-danger text-danger",
                      )}
                    >
                      <span className="truncate">{selectedCapturerName}</span>
                      <ChevronDown
                        className={cn(
                          "h-4 w-4 shrink-0 text-muted transition-transform duration-150",
                          activePopover === "captador" && "rotate-180 text-primary",
                        )}
                        aria-hidden="true"
                      />
                    </button>

                    {activePopover === "captador" ? (
                      <SearchableListPopover
                        title="Captado por"
                        closeAriaLabel="Cerrar selector de captador"
                        listboxAriaLabel="Lista de captadores"
                        searchPlaceholder="Buscar captador…"
                        searchAriaLabel="Buscar captador"
                        searchValue={capturerSearch}
                        onSearchChange={setCapturerSearch}
                        options={capturerOptions}
                        selectedId={promoterId}
                        emptyLabel="No se encontraron captadores"
                        onSelect={(nextId) => {
                          setPromoterId(nextId);
                          setActivePopover(null);
                        }}
                        onClose={() => setActivePopover(null)}
                        className="left-0 right-0 sm:w-full"
                      />
                    ) : null}
                  </div>
                </Field>
              ) : null}

              <Field label="Supervisor" htmlFor="supervisor-trigger">
                <div ref={supervisorBoxRef} className="relative w-full">
                  <button
                    id="supervisor-trigger"
                    type="button"
                    aria-expanded={activePopover === "supervisor"}
                    aria-haspopup="listbox"
                    onClick={() => {
                      setSupervisorSearch("");
                      setActivePopover((prev) =>
                        prev === "supervisor" ? null : "supervisor",
                      );
                    }}
                    className={cn(
                      "flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer text-left",
                      activePopover === "supervisor"
                        ? "border-primary bg-primary/5 text-primary shadow-2xs"
                        : "border-border/80 bg-surface text-foreground hover:bg-surface-muted/50",
                    )}
                  >
                    <span className="truncate">{selectedSupervisorName}</span>
                    <ChevronDown
                      className={cn(
                        "h-4 w-4 shrink-0 text-muted transition-transform duration-150",
                        activePopover === "supervisor" && "rotate-180 text-primary",
                      )}
                      aria-hidden="true"
                    />
                  </button>

                  {activePopover === "supervisor" ? (
                    <SearchableListPopover
                      title="Supervisor de entrega"
                      closeAriaLabel="Cerrar selector de supervisor"
                      listboxAriaLabel="Lista de supervisores"
                      searchPlaceholder="Buscar supervisor…"
                      searchAriaLabel="Buscar supervisor"
                      searchValue={supervisorSearch}
                      onSearchChange={setSupervisorSearch}
                      options={supervisorOptions}
                      selectedId={supervisorId}
                      emptyLabel="No se encontraron supervisores"
                      onSelect={(nextId) => {
                        setSupervisorId(nextId);
                        setActivePopover(null);
                      }}
                      onClose={() => setActivePopover(null)}
                      className="left-0 right-0 sm:w-full"
                    />
                  ) : null}
                </div>
              </Field>
            </div>
          </Card>
        </div>

        {/* Columna derecha: Resumen financiero homogenizado + FormActionBar 35%/65% */}
        <div className="flex flex-col gap-4 lg:col-span-5 lg:sticky lg:top-20">
          <section className="flex flex-col gap-2">
            <h2 className="text-xs font-bold uppercase tracking-wider text-muted">
              4. Resumen financiero
            </h2>
            <OrderLiveTotals
              totals={totals}
              totalQuantity={parsedQty}
              unitPrice={parsedPrice}
              discount={conPremio ? 0 : Number(discount) || 0}
              ivaPct={Number(ivaPct) || 0}
            />
            {order.monto_pagado_usd > 0 ? (
              <p className="rounded-xl border border-border/60 bg-surface-muted/40 px-3 py-2 text-xs font-mono tabular-nums text-muted">
                Ya se han pagado{" "}
                <strong className="text-foreground">
                  {formatRef(order.monto_pagado_usd)}
                </strong>{" "}
                de este pedido.
              </p>
            ) : null}
          </section>

          <div className="sticky bottom-4 md:static z-20 w-full rounded-2xl border border-border/80 md:border-0 bg-surface/95 md:bg-transparent p-3 md:p-0 shadow-float md:shadow-none backdrop-blur-md">
            <FormActionBar
              submitType="button"
              size="lg"
              cancelLabel="Cancelar"
              submitLabel="Guardar"
              loading={submitting}
              disabled={!hasChanges}
              onCancel={() => router.push(`/pedidos/${id}`)}
              onSubmit={() => void handleSave()}
            />
          </div>
        </div>
      </div>

      <OrderLineEditorSheet
        open={lineEditorOpen}
        mode="edit"
        products={products}
        saleType={saleType}
        canEditPrice={canEditPrice}
        canDelete={false}
        initialLine={{
          id: "edit-line",
          productoId: productId,
          cantidad: quantity,
          precioUnitario: unitPrice,
        }}
        onSave={(draft) => {
          setProductId(draft.productoId);
          setQuantity(draft.cantidad);
          setUnitPrice(draft.precioUnitario);
          setErrors((prev) => {
            const next = { ...prev };
            delete next.cantidad;
            delete next.precio;
            return next;
          });
          setLineEditorOpen(false);
        }}
        onClose={() => setLineEditorOpen(false)}
      />
    </div>
  );
}
