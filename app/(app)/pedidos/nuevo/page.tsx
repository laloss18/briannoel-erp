"use client";

import { useRouter } from "next/navigation";
import { Ban, Check, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CapsuleToggle } from "@/components/ui/capsule-toggle";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Select } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { LoadingScreen, Spinner } from "@/components/ui/spinner";
import { CustomerQuickSelector } from "@/components/orders/customer-quick-selector";
import { OrderLiveTotals } from "@/components/orders/order-live-totals";
import { OrderConditionChips } from "@/components/orders/order-condition-chips";
import { ComboboxCreatable } from "@/components/ui/combobox-creatable";
import { useCurrencyRef } from "@/lib/hooks/use-currency-ref";
import { TIPO_VENTA_LABELS } from "@/lib/utils/labels";
import { canCreateOrder, canManageCredit } from "@/lib/domain/permissions";
import { useSession } from "@/lib/session/session-provider";
import { useNewOrder } from "@/lib/hooks/use-new-order";

export default function NuevoPedidoPage() {
  const { user } = useSession();
  const router = useRouter();
  const { formatRef } = useCurrencyRef();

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
    products,
    lineItems,
    addLineItem,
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

          <Card className="flex flex-col gap-4 p-4 sm:p-5">
            <h2 className="text-sm font-bold uppercase tracking-wider text-muted">
              2. Tipo de venta y cantidad
            </h2>

            <div>
              <p className="mb-2 text-sm font-medium text-foreground">Modalidad de venta</p>
              <CapsuleToggle
                options={[
                  { value: "credito", label: TIPO_VENTA_LABELS.credito },
                  { value: "contado", label: TIPO_VENTA_LABELS.contado },
                ]}
                value={saleType}
                onChange={(val) => changeSaleType(val as "credito" | "contado")}
                className="w-full"
              />
            </div>

            {/* Products Section Header & Line Items */}
            <div className="flex flex-col gap-2.5 pt-1">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-muted">
                    Productos del pedido
                  </span>
                  <span className="inline-flex items-center rounded-full bg-primary/10 text-primary px-2.5 py-0.5 text-xs font-bold">
                    {totals.cantidad} {totals.cantidad === 1 ? "caja" : "cajas"}
                  </span>
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={addLineItem}
                  aria-label="Agregar producto"
                  title="Agregar producto"
                  className="h-9 w-9 p-0 flex items-center justify-center rounded-xl shrink-0"
                >
                  <Plus className="h-4 w-4 text-primary" aria-hidden="true" />
                </Button>
              </div>

              {/* Flat minimalistic line items list (Rial style) */}
              <div className="rounded-2xl border border-border/70 bg-surface-muted/20 divide-y divide-border/60 overflow-hidden">
                {lineItems.map((lineItem, index) => {
                  const errorProd = errors[`renglon_${index}_prod`];
                  const errorCant = errors[`renglon_${index}_cant`];
                  const errorPrecio = errors[`renglon_${index}_precio`];
                  const lineSubtotal =
                    (Number(lineItem.cantidad) || 0) * (Number(lineItem.precioUnitario) || 0);

                  return (
                    <div
                      key={lineItem.id}
                      className="p-3 sm:p-3.5 flex flex-col gap-2 transition-colors hover:bg-surface/50"
                    >
                      {/* Top Row: Product Selector + Total Amount of Product + Delete Button */}
                      <div className="flex items-center gap-2">
                        <div className="flex-1 min-w-0">
                          <Select
                            value={lineItem.productoId}
                            onChange={(e) =>
                              updateLineItem(lineItem.id, { productoId: e.target.value })
                            }
                            className="text-xs font-bold h-10 min-h-[40px] pl-2.5 pr-7 bg-surface rounded-xl border-border/70"
                          >
                            {products.map((prod) => (
                              <option key={prod.id} value={prod.id}>
                                {prod.nombre}
                              </option>
                            ))}
                          </Select>
                          {errorProd ? (
                            <span className="text-xs text-danger mt-1 block font-medium">
                              {errorProd}
                            </span>
                          ) : null}
                        </div>

                        {/* Monto total de este producto al lado del dropdown */}
                        <div className="text-right shrink-0">
                          <span className="font-mono font-black text-foreground text-sm sm:text-base tabular-nums">
                            {formatRef(lineSubtotal)}
                          </span>
                        </div>

                        {lineItems.length > 1 ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="compact"
                            onClick={() => removeLineItem(lineItem.id)}
                            className="h-10 w-10 p-0 shrink-0 rounded-xl border border-border/60 bg-surface text-muted hover:text-danger hover:border-danger/40 hover:bg-danger-soft/30 flex items-center justify-center cursor-pointer"
                            aria-label={`Quitar renglón ${index + 1}`}
                            title={`Quitar renglón ${index + 1}`}
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </Button>
                        ) : null}
                      </div>

                      {/* Bottom Row: Chips con cantidad (volumen) y precio unitario uno al lado del otro */}
                      <div className="flex items-center gap-2 pt-0.5 text-xs">
                        {/* Cantidad Stepper */}
                        <div className="inline-flex items-center gap-1 bg-surface border border-border/70 rounded-full p-0.5 shadow-2xs">
                          <button
                            type="button"
                            onClick={() => {
                              const current = Math.max(1, (Number(lineItem.cantidad) || 1) - 1);
                              updateLineItem(lineItem.id, { cantidad: String(current) });
                            }}
                            className="size-7 rounded-full bg-surface-muted hover:bg-border/60 active:scale-90 flex items-center justify-center font-bold text-foreground text-sm cursor-pointer select-none"
                            aria-label="Disminuir cantidad"
                          >
                            -
                          </button>
                          <Input
                            id={index === 0 ? "pedido-cantidad" : `pedido-cantidad-${index}`}
                            inputMode="numeric"
                            pattern="[0-9]*"
                            value={lineItem.cantidad}
                            onChange={(e) =>
                              updateLineItem(lineItem.id, {
                                cantidad: e.target.value.replace(/\D/g, ""),
                              })
                            }
                            placeholder="1"
                            className="w-10 h-7 min-h-[28px] text-center font-bold text-xs p-0 border-0 bg-transparent focus-visible:ring-0 focus-visible:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const current = (Number(lineItem.cantidad) || 0) + 1;
                              updateLineItem(lineItem.id, { cantidad: String(current) });
                            }}
                            className="size-7 rounded-full bg-surface-muted hover:bg-border/60 active:scale-90 flex items-center justify-center font-bold text-foreground text-sm cursor-pointer select-none"
                            aria-label="Aumentar cantidad"
                          >
                            +
                          </button>
                          <span className="text-[11px] font-semibold text-muted pr-2">cajas</span>
                        </div>

                        {/* Precio Unitario */}
                        <div className="inline-flex items-center gap-1 bg-surface border border-border/70 rounded-xl px-2.5 py-1">
                          <span className="text-xs font-semibold text-muted">$</span>
                          <Input
                            id={index === 0 ? "pedido-precio" : `pedido-precio-${index}`}
                            inputMode="decimal"
                            value={lineItem.precioUnitario}
                            disabled={!managesCredit}
                            onChange={(e) =>
                              updateLineItem(lineItem.id, { precioUnitario: e.target.value })
                            }
                            placeholder="2.00"
                            className="w-14 h-7 min-h-[28px] text-center font-bold text-xs p-0 border-0 bg-transparent focus-visible:ring-0 focus-visible:outline-none disabled:opacity-60"
                          />
                          <span className="text-xs font-medium text-muted">c/u</span>
                        </div>
                      </div>

                      {/* Error messages if any */}
                      {(errorCant || errorPrecio) ? (
                        <div className="flex items-center gap-3 text-xs text-danger font-medium pt-0.5">
                          {errorCant && <span>• {errorCant}</span>}
                          {errorPrecio && <span>• {errorPrecio}</span>}
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Commercial Conditions Row (IVA, Credit Days, Discount) via Interactive Chips */}
            {managesCredit ? (
              <div className="pt-1 border-t border-border/50">
                <OrderConditionChips
                  ivaPct={ivaPct}
                  onIvaChange={setIvaPct}
                  creditDays={creditDays}
                  onCreditDaysChange={setCreditDays}
                  discount={discount}
                  onDiscountChange={setDiscount}
                  isCredit={saleType === "credito"}
                  errors={{
                    ivaPct: errors.ivaPct,
                    diasCredito: errors.diasCredito,
                    descuento: errors.descuento,
                  }}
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
                      className="h-10 min-h-[40px] text-xs font-semibold"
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

          <div className="sticky bottom-4 md:static z-20 -mx-2 md:mx-0 rounded-2xl border border-border/80 md:border-0 bg-surface/95 md:bg-transparent p-3 md:p-0 shadow-float md:shadow-none backdrop-blur-md">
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
    </div>
  );
}
