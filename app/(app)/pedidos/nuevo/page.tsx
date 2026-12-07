"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpDown, Ban, Check, ChevronRight, Gift, Plus, Search, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CapsuleToggle } from "@/components/ui/capsule-toggle";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Select } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { normalizeSearchText } from "@/components/ui/searchable-list-popover";
import { LoadingScreen, Spinner } from "@/components/ui/spinner";
import { CustomerQuickSelector } from "@/components/orders/customer-quick-selector";
import { OrderLineEditorSheet } from "@/components/orders/order-line-editor-sheet";
import { OrderLiveTotals } from "@/components/orders/order-live-totals";
import { OrderConditionChips, PrizePickerModal } from "@/components/orders/order-condition-chips";
import { ComboboxCreatable } from "@/components/ui/combobox-creatable";
import { useCurrencyRef } from "@/lib/hooks/use-currency-ref";
import { cn } from "@/lib/utils/cn";
import { formatNumber } from "@/lib/utils/format";
import { TIPO_VENTA_LABELS } from "@/lib/utils/labels";
import { canCreateOrder, canManageCredit, canViewAmounts } from "@/lib/domain/permissions";
import { useSession } from "@/lib/session/session-provider";
import { useNewOrder } from "@/lib/hooks/use-new-order";

type EditorState = { mode: "add" } | { mode: "edit"; lineId: string } | null;

export default function NuevoPedidoPage() {
  const { user } = useSession();
  const router = useRouter();
  const { formatRef, formatWithEquivalent } = useCurrencyRef();

  const {
    customers,
    orders,
    supervisors,
    promoters,
    config,
    ready,
    submitting,
    customer,
    setCustomer,
    saleType,
    changeSaleType,
    conPremio,
    toggleConPremio,
    prizes,
    requestedPrizeId,
    requestedPrizeName,
    selectRequestedPrize,
    products,
    lineItems,
    appendLineItem,
    removeLineItem,
    updateLineItem,
    ivaPct,
    setIvaPct,
    supervisorId,
    setSupervisorId,
    promoterId,
    setPromoterId,
    createPromoter,
    creditDays,
    setCreditDays,
    discount,
    setDiscount,
    errors,
    blockedByInactive,
    totals,
    saveOrder,
  } = useNewOrder(user);

  const [editorState, setEditorState] = useState<EditorState>(null);
  const [promoterPrizeModalOpen, setPromoterPrizeModalOpen] = useState(false);
  const [lineFilter, setLineFilter] = useState("");
  const [sortByName, setSortByName] = useState(false);

  const productNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const prod of products) {
      map.set(prod.id, prod.nombre);
    }
    return map;
  }, [products]);

  const displayedLines = useMemo(() => {
    const indexed = lineItems.map((line, index) => ({
      line,
      index,
      productName: productNameById.get(line.productoId) ?? "Seleccionar producto",
    }));

    const query = lineItems.length > 5 ? normalizeSearchText(lineFilter.trim()) : "";
    const filtered = query
      ? indexed.filter((item) => normalizeSearchText(item.productName).includes(query))
      : indexed;

    if (!sortByName) return filtered;
    return [...filtered].sort((a, b) =>
      a.productName.localeCompare(b.productName, "es", { sensitivity: "base" }),
    );
  }, [lineItems, lineFilter, sortByName, productNameById]);

  const activeEditLine =
    editorState?.mode === "edit"
      ? lineItems.find((line) => line.id === editorState.lineId) ?? null
      : null;

  if (!user) return <LoadingScreen />;

  if (!canCreateOrder(user.role)) {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader title="Nuevo pedido" />
        <EmptyState
          icon={Ban}
          title="No puedes registrar pedidos"
          description="Solo el promotor y el personal con supervisión pueden crear pedidos."
        />
      </div>
    );
  }

  if (!ready || !config) return <LoadingScreen label="Preparando el pedido…" />;

  const managesCredit = canManageCredit(user.role);
  const isManagement = user.role === "owner" || user.role === "admin";

  return (
    <div className="flex flex-col gap-5 pb-24">
      <PageHeader
        title="Nuevo pedido"
        subtitle="Galletas Trigo de Oro 90g"
      />

      {errors.general ? (
        <div className="rounded-2xl border border-danger/40 bg-danger-soft p-3 text-sm text-danger font-medium">
          {errors.general}
        </div>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="flex flex-col gap-5 lg:col-span-7">
          <Card className="flex flex-col gap-3 p-4 sm:p-5">
            <h2 className="text-sm font-bold uppercase tracking-wider text-muted">
              1. Cliente
            </h2>
            <CustomerQuickSelector
              customers={customers}
              orders={orders}
              selectedCustomer={customer}
              onSelectCustomer={setCustomer}
              onCreateNew={() => router.push("/clientes/nuevo")}
            />
            {errors.cliente ? (
              <p className="text-xs text-danger font-medium">{errors.cliente}</p>
            ) : null}
          </Card>

          <Card className="flex flex-col gap-3.5 p-4 sm:p-5">
            <h2 className="text-sm font-bold uppercase tracking-wider text-muted">
              2. Tipo de venta y cantidad
            </h2>

            <CapsuleToggle
              size="sm"
              fullWidth
              options={[
                { value: "credito", label: TIPO_VENTA_LABELS.credito },
                { value: "contado", label: TIPO_VENTA_LABELS.contado },
              ]}
              value={saleType}
              onChange={(val) => changeSaleType(val as "credito" | "contado")}
              className="w-full [&_button]:min-h-[44px] sm:[&_button]:min-h-[36px]"
            />

            {/* Scalable Products Section (Compact rows + Scroll container + Add/Edit Drawer) */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-bold uppercase tracking-wider text-muted">
                    Productos del pedido
                  </span>
                  <Badge tone="primary" size="sm" className="font-mono tabular-nums">
                    {formatNumber(lineItems.length)} {lineItems.length === 1 ? "producto" : "productos"} · {formatNumber(totals.cantidad)} {totals.cantidad === 1 ? "unidad" : "unidades"}
                  </Badge>
                </div>

                {lineItems.length > 1 ? (
                  <Button
                    type="button"
                    variant={sortByName ? "outline" : "secondary"}
                    size="sm"
                    onClick={() => setSortByName((prev) => !prev)}
                    aria-pressed={sortByName}
                    className="min-h-[44px] rounded-full px-3 text-xs font-semibold shadow-none shrink-0"
                  >
                    <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{sortByName ? "A-Z" : "Ordenar"}</span>
                  </Button>
                ) : null}
              </div>

              <div className="rounded-2xl border border-border/70 bg-surface overflow-hidden shadow-2xs">
                {lineItems.length > 5 ? (
                  <div className="relative flex items-center border-b border-border/60 bg-surface-muted/30">
                    <Search
                      className="pointer-events-none absolute left-3.5 h-4 w-4 text-muted shrink-0"
                      aria-hidden="true"
                    />
                    <Input
                      type="text"
                      value={lineFilter}
                      onChange={(e) => setLineFilter(e.target.value)}
                      placeholder="Buscar producto agregado…"
                      aria-label="Buscar en productos del pedido"
                      className="h-11 min-h-[44px] rounded-none border-0 bg-transparent pl-10 pr-12 text-sm font-medium focus:bg-transparent focus:ring-0 hover:bg-transparent"
                    />
                    {lineFilter.trim().length > 0 ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setLineFilter("")}
                        aria-label="Limpiar filtro de productos"
                        className="absolute right-1 min-h-[44px] min-w-[44px] p-0 rounded-full text-muted hover:text-foreground"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    ) : null}
                  </div>
                ) : null}

                <div className="max-h-[320px] overflow-y-auto divide-y divide-border/60">
                  {displayedLines.length === 0 ? (
                    <p className="p-4 text-center text-xs text-muted">
                      Ningún producto coincide con &quot;{lineFilter.trim()}&quot;.
                    </p>
                  ) : (
                    displayedLines.map(({ line: lineItem, index, productName }) => {
                      const errorProd = errors[`renglon_${index}_prod`];
                      const errorCant = errors[`renglon_${index}_cant`];
                      const errorPrecio = errors[`renglon_${index}_precio`];
                      const qty = Number(lineItem.cantidad) || 0;
                      const unitPrice = Number(lineItem.precioUnitario) || 0;
                      const lineSubtotal = qty * unitPrice;
                      const formatted = formatWithEquivalent(lineSubtotal);
                      const hasError = Boolean(errorProd || errorCant || errorPrecio);

                      return (
                        <Button
                          key={lineItem.id}
                          type="button"
                          variant="ghost"
                          onClick={() => setEditorState({ mode: "edit", lineId: lineItem.id })}
                          aria-label={`Editar producto ${productName}`}
                          className={cn(
                            "flex min-h-[64px] w-full items-center justify-between gap-2 rounded-none pl-4 pr-3 py-3 text-left font-normal tracking-normal hover:bg-surface-muted/50 active:bg-surface-muted active:scale-100",
                            hasError && "bg-danger-soft/20",
                          )}
                        >
                          <div className="flex flex-1 min-w-0 flex-col justify-center gap-0.5">
                            <div className="flex items-baseline justify-between gap-2.5 min-w-0">
                              <span className="text-sm font-semibold text-foreground leading-5 truncate min-w-0">
                                {productName}
                              </span>
                              <span className="text-sm font-bold font-mono text-foreground leading-5 tabular-nums shrink-0 text-right">
                                {formatted.principal}
                              </span>
                            </div>

                            <div className="flex items-baseline justify-between gap-2.5 min-w-0">
                              <span className="text-xs font-medium font-mono text-muted leading-4 tabular-nums truncate min-w-0">
                                {formatNumber(qty)} {qty === 1 ? "unidad" : "unidades"} × {formatRef(unitPrice, 4)}
                              </span>
                              {formatted.ves ? (
                                <span className="text-xs font-medium font-mono text-muted leading-4 tabular-nums shrink-0 text-right">
                                  {formatted.ves}
                                </span>
                              ) : null}
                            </div>

                            {hasError ? (
                              <span className="text-xs font-semibold text-danger leading-4 truncate">
                                {errorProd || errorCant || errorPrecio}
                              </span>
                            ) : null}
                          </div>

                          <ChevronRight className="h-3.5 w-3.5 text-muted/45 shrink-0" aria-hidden="true" />
                        </Button>
                      );
                    })
                  )}
                </div>

                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setEditorState({ mode: "add" })}
                  aria-label="Agregar producto"
                  className="flex min-h-[54px] w-full items-center justify-start gap-3 rounded-none border-t border-border/60 px-4 py-3 text-left font-semibold tracking-normal hover:bg-surface-muted/50 active:bg-surface-muted active:scale-100"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border/70 bg-surface-muted/40 text-muted">
                    <Plus className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="text-sm font-semibold text-foreground/80">
                    Agregar producto
                  </span>
                </Button>
              </div>
            </div>

            {/* Commercial Conditions Row (IVA, Credit Days, Prize, Discount) via Interactive Chips */}
            {managesCredit ? (
              <div className="pt-1 border-t border-border/50 flex flex-col gap-2">
                <OrderConditionChips
                  ivaPct={ivaPct}
                  onIvaChange={setIvaPct}
                  creditDays={creditDays}
                  onCreditDaysChange={setCreditDays}
                  discount={discount}
                  onDiscountChange={setDiscount}
                  isCredit={saleType === "credito"}
                  conPremio={conPremio}
                  onConPremioChange={toggleConPremio}
                  prizes={prizes}
                  selectedPrizeId={requestedPrizeId}
                  selectedPrizeName={requestedPrizeName}
                  onSelectPrize={selectRequestedPrize}
                  errors={{
                    ivaPct: errors.ivaPct,
                    diasCredito: errors.diasCredito,
                    descuento: errors.descuento,
                    premio: errors.premio,
                  }}
                />
                {saleType === "credito" && conPremio ? (
                  <div className="flex items-center gap-2 rounded-xl border border-primary-border bg-primary-soft/60 px-3 py-2 text-xs text-primary font-semibold">
                    <Gift className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      {requestedPrizeName
                        ? `Premio solicitado: ${requestedPrizeName} · `
                        : "Opción a premio activa · "}
                      Precio full ({formatRef(config.precioUnitarioPremio, 4)}/u), mínimo{" "}
                      {formatNumber(config.unidadesMinimasPremio)} unid. pagando dentro de {creditDays || config.plazoCreditoDefault} días.
                    </span>
                  </div>
                ) : null}
              </div>
            ) : saleType === "credito" ? (
              <div className="pt-2 border-t border-border/50 flex flex-col gap-2">
                <button
                  type="button"
                  id="chip-con-premio"
                  data-testid="chip-con-premio"
                  aria-pressed={conPremio}
                  onClick={() => setPromoterPrizeModalOpen(true)}
                  className={cn(
                    "flex min-h-[52px] w-full items-center justify-between gap-3 rounded-2xl px-3.5 py-2.5 border shadow-2xs transition-all cursor-pointer select-none text-left active:scale-[0.99]",
                    conPremio
                      ? "bg-primary-soft/50 border-primary-border hover:bg-primary-soft/75"
                      : "bg-surface border-border/60 hover:bg-surface-muted/50",
                    errors.premio && "border-danger bg-danger-soft/20",
                  )}
                >
                  <div className="flex items-center gap-2.5 min-w-0 shrink-0">
                    <span
                      className={cn(
                        "flex h-8 w-8 shrink-0 items-center justify-center rounded-xl",
                        conPremio
                          ? "bg-primary-soft text-primary"
                          : "bg-surface-muted/80 text-muted",
                      )}
                    >
                      <Gift className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <span className="text-sm font-semibold text-foreground/85">Premio</span>
                  </div>
                  <div className="flex items-center gap-1.5 min-w-0 justify-end">
                    <span
                      className={cn(
                        "text-sm font-bold truncate text-right",
                        conPremio ? "text-primary" : "text-muted",
                      )}
                    >
                      {conPremio && requestedPrizeName ? requestedPrizeName : "Sin premio"}
                    </span>
                    <ChevronRight className="h-4 w-4 text-muted/60 shrink-0" aria-hidden="true" />
                  </div>
                </button>
                {conPremio && !canViewAmounts(user.role) ? (
                  <p className="text-xs font-medium text-muted px-1">
                    Desde {formatNumber(config.unidadesMinimasPremio)} unid. · pago en {config.plazoCreditoDefault} días
                  </p>
                ) : null}
                {errors.premio ? (
                  <p className="text-xs font-medium text-danger px-1">• Premio: {errors.premio}</p>
                ) : null}
                <PrizePickerModal
                  open={promoterPrizeModalOpen}
                  onClose={() => setPromoterPrizeModalOpen(false)}
                  prizes={prizes}
                  selectedPrizeId={requestedPrizeId}
                  conPremio={conPremio}
                  onSelect={selectRequestedPrize}
                />
              </div>
            ) : null}

            {/* Attribution Section for Management */}
            {isManagement ? (
              <div className="flex flex-col gap-2 pt-2 border-t border-border/50 text-xs">
                <span className="text-xs font-bold uppercase tracking-wider text-muted">
                  Atribución del pedido
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor="pedido-captador"
                      className="text-xs font-semibold text-muted"
                    >
                      Captado por (promotor) *
                    </label>
                    <ComboboxCreatable
                      id="pedido-captador"
                      options={promoters.map((p) => ({
                        value: p.id,
                        label: p.name,
                        sublabel: p.phone || undefined,
                      }))}
                      value={promoterId}
                      onChange={setPromoterId}
                      onCreate={createPromoter}
                      placeholder="Buscar o escribir promotor..."
                      createLabel="Crear promotor"
                      emptyText="No se encontraron promotores"
                      required
                      className="[&_button[aria-label^='Limpiar']]:min-h-[44px] [&_button[aria-label^='Limpiar']]:min-w-[44px] [&_button[aria-label^='Desplegar']]:min-h-[44px] [&_button[aria-label^='Desplegar']]:min-w-[44px] [&_input[role='combobox']]:min-h-[44px] [&_input[role='combobox']]:pr-24"
                    />
                    {errors.captador && (
                      <span className="text-xs text-danger font-medium">
                        {errors.captador}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor="pedido-supervisor"
                      className="text-xs font-semibold text-muted"
                    >
                      Supervisor asignado
                    </label>
                    <Select
                      id="pedido-supervisor"
                      value={supervisorId}
                      onChange={(e) => setSupervisorId(e.target.value)}
                      className="h-11 min-h-[44px] text-xs font-semibold"
                    >
                      <option value="">Sin supervisor asignado</option>
                      {supervisors.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </Select>
                  </div>
                </div>
              </div>
            ) : null}
          </Card>
        </div>

        <div className="flex flex-col gap-4 lg:col-span-5 lg:sticky lg:top-20">
          <section className="flex flex-col gap-2">
            <h2 className="text-sm font-bold uppercase tracking-wider text-muted">
              3. Resumen financiero
            </h2>
            <OrderLiveTotals
              totals={totals}
              unitPrice={totals.precioUnitario}
              discount={Number(discount) || 0}
              ivaPct={Number(ivaPct) || 0}
              creditLimit={customer?.limite_credito}
            />
          </section>

          <div className="sticky bottom-4 md:static z-20 w-full rounded-2xl border border-border/80 md:border-0 bg-surface/95 md:bg-transparent p-3 md:p-0 shadow-float md:shadow-none backdrop-blur-md flex flex-col gap-2">
            {!customer && !submitting ? (
              <p className="text-xs font-medium text-muted text-center">
                Selecciona un cliente en el paso 1 para habilitar la confirmación
              </p>
            ) : null}
            <Button
              size="lg"
              variant="primary"
              fullWidth
              disabled={submitting || blockedByInactive || !customer}
              onClick={saveOrder}
              className="min-h-14 text-base font-bold"
            >
              {submitting ? (
                <>
                  <Spinner className="h-5 w-5" />
                  Guardando pedido…
                </>
              ) : (
                <>
                  <Check className="h-5 w-5" />
                  Confirmar pedido
                </>
              )}
            </Button>
          </div>
        </div>
      </div>
      <OrderLineEditorSheet
        open={Boolean(editorState)}
        mode={editorState?.mode === "edit" ? "edit" : "add"}
        products={products}
        saleType={saleType}
        canEditPrice={managesCredit}
        canDelete={lineItems.length > 1}
        initialLine={activeEditLine}
        onSave={(draft) => {
          if (editorState?.mode === "edit") {
            updateLineItem(editorState.lineId, draft);
          } else {
            appendLineItem(draft);
          }
          setEditorState(null);
        }}
        onDelete={
          editorState?.mode === "edit"
            ? () => removeLineItem(editorState.lineId)
            : undefined
        }
        onClose={() => setEditorState(null)}
      />
    </div>
  );
}
