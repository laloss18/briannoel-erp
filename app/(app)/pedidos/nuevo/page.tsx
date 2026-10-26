"use client";

import { useRouter } from "next/navigation";
import { Ban, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { LoadingScreen, Spinner } from "@/components/ui/spinner";
import { ClienteSelectorRapido } from "@/components/pedidos/cliente-selector-rapido";
import { PedidoTotalesLive } from "@/components/pedidos/pedido-totales-live";
import { TIPO_VENTA_LABELS } from "@/lib/labels";
import { puedeCrearPedido, puedeGestionarCredito } from "@/lib/permisos";
import { useSession } from "@/lib/session/session-provider";
import { useNuevoPedido } from "@/lib/hooks/use-nuevo-pedido";

export default function NuevoPedidoPage() {
  const { user } = useSession();
  const router = useRouter();

  const {
    clientes,
    pedidos,
    supervisores,
    promotores,
    config,
    listo,
    enviando,
    cliente,
    setCliente,
    tipoVenta,
    cambiarTipoVenta,
    cantidad,
    setCantidad,
    precio,
    setPrecio,
    ivaPct,
    setIvaPct,
    supervisorId,
    setSupervisorId,
    captadorId,
    setCaptadorId,
    diasCredito,
    setDiasCredito,
    descuento,
    setDescuento,
    errores,
    bloqueadoPorInactivo,
    totales,
    guardar,
  } = useNuevoPedido(user);

  if (!user) return <LoadingScreen />;

  if (!puedeCrearPedido(user.role)) {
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

  if (!listo || !config) return <LoadingScreen label="Preparando el pedido…" />;

  const gestionaFecha = puedeGestionarCredito(user.role);
  const esGerencia = user.role === "owner" || user.role === "admin";

  return (
    <div className="flex flex-col gap-5 pb-24">
      <PageHeader
        title="Nuevo pedido"
        subtitle="Galletas Trigo de Oro 90g"
      />

      {errores.general ? (
        <div className="rounded-2xl border border-danger/40 bg-danger-soft p-3 text-sm text-danger font-medium">
          {errores.general}
        </div>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="flex flex-col gap-5 lg:col-span-7">
          {/* 1. Selección ágil de Cliente */}
          <Card className="flex flex-col gap-3 p-4 sm:p-5">
            <h2 className="text-sm font-bold uppercase tracking-wider text-muted">
              1. Cliente
            </h2>
            <ClienteSelectorRapido
              clientes={clientes}
              pedidos={pedidos}
              clienteSeleccionado={cliente}
              onSelectCliente={setCliente}
              onCrearNuevo={() => router.push("/clientes/nuevo")}
            />
            {errores.cliente ? (
              <p className="text-xs text-danger font-medium">{errores.cliente}</p>
            ) : null}
          </Card>

          {/* 2. Condiciones de Venta */}
          <Card className="flex flex-col gap-4 p-4 sm:p-5">
            <h2 className="text-sm font-bold uppercase tracking-wider text-muted">
              2. Tipo de venta y cantidad
            </h2>

            <div>
              <p className="mb-2 text-sm font-medium text-foreground">Modalidad de venta</p>
              <div className="grid grid-cols-2 gap-2">
                {(["credito", "contado"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => cambiarTipoVenta(t)}
                    className={
                      tipoVenta === t
                        ? "min-h-12 rounded-xl bg-primary-soft border-2 border-primary/40 px-3 text-sm font-bold text-primary shadow-2xs"
                        : "min-h-12 rounded-xl bg-surface-muted px-3 text-sm font-medium text-muted hover:bg-border/60"
                    }
                  >
                    {TIPO_VENTA_LABELS[t]}
                  </button>
                ))}
              </div>
            </div>

            <Field
              label="Cantidad (cajas)"
              htmlFor="pedido-cantidad"
              required
              error={errores.cantidad}
              hint="Número de cajas a despachar."
            >
              <Input
                id="pedido-cantidad"
                inputMode="numeric"
                pattern="[0-9]*"
                value={cantidad}
                onChange={(e) => setCantidad(e.target.value.replace(/\D/g, ""))}
                placeholder="Ej: 20"
                className="text-lg font-bold"
              />
            </Field>

            {gestionaFecha ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field
                  label="Precio unitario (USD)"
                  htmlFor="pedido-precio"
                  required
                  error={errores.precio}
                  hint="Con IVA incluido."
                >
                  <Input
                    id="pedido-precio"
                    inputMode="decimal"
                    value={precio}
                    onChange={(e) => setPrecio(e.target.value)}
                  />
                </Field>

                <Field label="IVA (%)" htmlFor="pedido-iva" error={errores.ivaPct}>
                  <Input
                    id="pedido-iva"
                    inputMode="decimal"
                    value={ivaPct}
                    onChange={(e) => setIvaPct(e.target.value)}
                  />
                </Field>
              </div>
            ) : null}

            {tipoVenta === "credito" && gestionaFecha ? (
              <Field
                label="Días de crédito"
                htmlFor="pedido-dias-credito"
                required
                error={errores.diasCredito}
                hint="Días de plazo a partir de la entrega."
              >
                <Input
                  id="pedido-dias-credito"
                  inputMode="numeric"
                  value={diasCredito}
                  onChange={(e) => setDiasCredito(e.target.value.replace(/\D/g, ""))}
                />
              </Field>
            ) : null}

            {gestionaFecha ? (
              <Field
                label="Descuento (USD)"
                htmlFor="pedido-descuento"
                error={errores.descuento}
                hint="Descuento opcional sobre el pedido."
              >
                <Input
                  id="pedido-descuento"
                  inputMode="decimal"
                  value={descuento}
                  onChange={(e) => setDescuento(e.target.value)}
                />
              </Field>
            ) : null}

            {esGerencia ? (
              <Field
                label="Captado por (promotor)"
                htmlFor="pedido-captador"
                required
                error={errores.captador}
              >
                <Select
                  id="pedido-captador"
                  value={captadorId}
                  onChange={(e) => setCaptadorId(e.target.value)}
                >
                  <option value="">Selecciona el promotor</option>
                  {promotores.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </Select>
              </Field>
            ) : null}

            {esGerencia ? (
              <Field
                label="Supervisor asignado"
                htmlFor="pedido-supervisor"
                hint="Supervisor encargado de la entrega."
              >
                <Select
                  id="pedido-supervisor"
                  value={supervisorId}
                  onChange={(e) => setSupervisorId(e.target.value)}
                >
                  <option value="">Sin supervisor asignado</option>
                  {supervisores.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </Select>
              </Field>
            ) : null}
          </Card>
        </div>

        {/* 3. Totales en vivo y Confirmación (fijo a la derecha en desktop, sticky en móvil) */}
        <div className="flex flex-col gap-4 lg:col-span-5 lg:sticky lg:top-20">
          <section className="flex flex-col gap-2">
            <h2 className="text-sm font-bold uppercase tracking-wider text-muted">
              3. Resumen financiero
            </h2>
            <PedidoTotalesLive
              totales={totales}
              precioUnitario={Number(precio) || 0}
              descuento={Number(descuento) || 0}
              ivaPct={Number(ivaPct) || 0}
              limiteCredito={cliente?.limite_credito}
            />
          </section>

          <div className="sticky bottom-16 md:static z-20 -mx-2 md:mx-0 rounded-2xl border border-border/80 md:border-0 bg-surface/95 md:bg-transparent p-3 md:p-0 shadow-float md:shadow-none backdrop-blur-md">
            <Button
              size="lg"
              variant="primary"
              fullWidth
              disabled={enviando || bloqueadoPorInactivo || !cliente}
              onClick={guardar}
              className="min-h-14 text-base font-bold"
            >
              {enviando ? (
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
