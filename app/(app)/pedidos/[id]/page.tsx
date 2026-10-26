"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  Ban,
  CheckCircle2,
  CreditCard,
  Edit,
  FileWarning,
  PackageCheck,
  Percent,
  Trash2,
  Undo2,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { CardMenu, type CardAction } from "@/components/ui/action-menu";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { PageHeader } from "@/components/ui/page-header";
import { Select } from "@/components/ui/input";
import { LoadingScreen } from "@/components/ui/spinner";
import { CobroForm } from "@/components/cobros/cobro-form";
import { PedidoInfoHeader } from "@/components/pedidos/pedido-info-header";
import { PedidoCobrosList } from "@/components/pedidos/pedido-cobros-list";
import { PedidoHistorialTimeline } from "@/components/pedidos/pedido-historial-timeline";
import { ModalCancelarPedido } from "@/components/pedidos/modales/modal-cancelar-pedido";
import { ModalRechazarPedido } from "@/components/pedidos/modales/modal-rechazar-pedido";
import { ModalEntregarPedido } from "@/components/pedidos/modales/modal-entregar-pedido";
import { ModalEditarDescuento } from "@/components/pedidos/modales/modal-editar-descuento";
import { ModalEliminarPedido } from "@/components/pedidos/modales/modal-eliminar-pedido";
import { usd } from "@/lib/format";
import { ESTADO_PEDIDO_LABELS, ESTADO_PEDIDO_TONE, TIPO_VENTA_LABELS } from "@/lib/labels";
import { esCobrable, idCorto } from "@/lib/pedidos";
import {
  puedeAsignarCobrador,
  puedeCancelarPedido,
  puedeEditarCobro,
  puedeEditarDescuento,
  puedeEditarPedido,
  puedeEliminarPedido,
  puedeEntregarPedido,
  puedeEvaluarPedido,
  puedeRegistrarCobroCliente,
  puedeVerificarCobro,
} from "@/lib/permisos";
import { useSession } from "@/lib/session/session-provider";
import { usePedidoDetalle } from "@/lib/hooks/use-pedido-detalle";

export default function PedidoDetallePage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const { user } = useSession();
  const router = useRouter();
  const [errorEntrega, setErrorEntrega] = useState<string | null>(null);

  const {
    pedido,
    cliente,
    historial,
    cobros,
    cobradores,
    supervisores,
    esGerencia,
    verMontos,
    saldo,
    terminal,
    accesoPermitido,
    procesando,
    modal,
    setModal,
    motivo,
    setMotivo,
    nuevoDescuento,
    setNuevoDescuento,
    supervisorEntregaId,
    setSupervisorEntregaId,
    cobroParaEditar,
    setCobroParaEditar,
    pagosExpandidosPara,
    setPagosExpandidosPara,
    eliminando,
    errorEliminar,
    cargar,
    nombrePerfil,
    cambiarEstado,
    guardarDescuento,
    guardarCobrador,
    alternarVerificacionCobro,
    confirmarEliminarPedido,
  } = usePedidoDetalle(id, user);

  if (!user) return <LoadingScreen />;
  if (pedido === undefined) return <LoadingScreen label="Cargando pedido…" />;

  if (pedido === null) {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader title="Pedido" />
        <EmptyState
          icon={FileWarning}
          title="Pedido no encontrado"
          description="Es posible que se haya eliminado o que el enlace sea incorrecto."
          action={<Button onClick={() => router.push("/pedidos")}>Volver a pedidos</Button>}
        />
      </div>
    );
  }

  if (!accesoPermitido) {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader title="Pedido" />
        <EmptyState
          icon={Ban}
          title="No puedes ver este pedido"
          description="Este pedido no forma parte de tu cartera."
          action={<Button onClick={() => router.push("/pedidos")}>Volver a pedidos</Button>}
        />
      </div>
    );
  }

  const puedeAprobar = puedeEvaluarPedido(user.role) && pedido.estado === "captado";
  const puedeRechazar = puedeEvaluarPedido(user.role) && pedido.estado === "captado";
  const puedeEntregar = puedeEntregarPedido(user.role) && pedido.estado === "evaluado";
  const puedeCancelar = puedeCancelarPedido(user.role) && !terminal;
  const puedeDescuento = puedeEditarDescuento(user.role) && !terminal;
  const puedeCobrar =
    puedeRegistrarCobroCliente(user.role) && saldo > 0 && esCobrable(pedido.estado);
  const puedeEditar = puedeEditarPedido(user.role, user.id, pedido) && !terminal;
  const editaCobros = puedeEditarCobro(user.role);
  const verificaCobros = puedeVerificarCobro(user.role);
  const puedeEliminar = puedeEliminarPedido(user.role);
  const muestraAsignacion =
    pedido.deuda_estado === "vencido" && puedeAsignarCobrador(user.role);

  async function entregar() {
    if (esGerencia && !supervisorEntregaId) {
      setErrorEntrega("Elige quién entregó el pedido.");
      return;
    }
    const supId = esGerencia ? supervisorEntregaId : user!.id;
    await cambiarEstado("entregado", { supervisor_id: supId });
  }

  const accionesSecundarias: CardAction[] = [
    ...(puedeRechazar
      ? [
          {
            key: "rechazar",
            label: "Rechazar",
            icon: XCircle,
            tone: "danger" as const,
            ariaLabel: "Rechazar pedido",
            disabled: procesando,
            onSelect: () => setModal("rechazar"),
          },
        ]
      : []),
    ...(puedeEditar
      ? [
          {
            key: "editar",
            label: "Editar",
            icon: Edit,
            ariaLabel: "Editar pedido",
            onSelect: () => router.push(`/pedidos/${id}/editar`),
          },
        ]
      : []),
    ...(puedeDescuento
      ? [
          {
            key: "descuento",
            label: "Descuento",
            icon: Percent,
            ariaLabel: "Aplicar descuento",
            disabled: procesando,
            onSelect: () => {
              setNuevoDescuento(String(pedido.descuento_usd));
              setModal("descuento");
            },
          },
        ]
      : []),
    ...(puedeCancelar
      ? [
          {
            key: "cancelar",
            label: "Cancelar",
            icon: Undo2,
            ariaLabel: "Cancelar pedido",
            disabled: procesando,
            onSelect: () => setModal("cancelar"),
          },
        ]
      : []),
    ...(puedeEliminar
      ? [
          {
            key: "eliminar",
            label: "Eliminar",
            icon: Trash2,
            tone: "danger" as const,
            ariaLabel: "Eliminar pedido",
            disabled: procesando,
            onSelect: () => setModal("eliminar_pedido_confirm"),
          },
        ]
      : []),
  ];

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title={idCorto(pedido.id)}
        subtitle={pedido.producto}
        action={
          <div className="flex items-center gap-1">
            <Badge tone={ESTADO_PEDIDO_TONE[pedido.estado]}>
              {ESTADO_PEDIDO_LABELS[pedido.estado]}
            </Badge>
            <CardMenu items={accionesSecundarias} />
          </div>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="flex flex-col gap-4 lg:col-span-5 lg:sticky lg:top-20">
          <PedidoInfoHeader
            pedido={pedido}
            cliente={cliente}
            nombrePerfil={nombrePerfil}
          />

          {muestraAsignacion ? (
            <Card className="flex flex-col gap-3 p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-foreground">Cobrador de esta deuda</span>
                <Badge tone={pedido.cobrador_asignado_id ? "info" : "neutral"}>
                  {pedido.cobrador_asignado_id
                    ? nombrePerfil(pedido.cobrador_asignado_id)
                    : "Sin asignar"}
                </Badge>
              </div>
              <Field
                label="Asignar a un cobrador"
                htmlFor="cobrador-pedido"
                hint="Esta deuda está vencida. Asígnale un cobrador; cada deuda se gestiona por separado."
              >
                <Select
                  id="cobrador-pedido"
                  value={pedido.cobrador_asignado_id ?? ""}
                  disabled={procesando}
                  onChange={(e) => void guardarCobrador(e.target.value)}
                >
                  <option value="">Sin cobrador</option>
                  {cobradores.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
              </Field>
            </Card>
          ) : null}

          {verMontos ? (
            <Card className="flex flex-col gap-3.5 p-4 sm:p-5">
              <div className="flex items-baseline justify-between gap-3 pb-1">
                <span className="text-sm text-muted">Monto total</span>
                <span className="text-2xl sm:text-3xl font-bold text-foreground">{usd(pedido.monto_total_usd)}</span>
              </div>

              <div className="flex flex-col gap-2 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted">Pagado</span>
                  <span className="font-semibold text-success">{usd(pedido.monto_pagado_usd)}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted font-medium">Saldo pendiente</span>
                  <span className={`font-bold text-base ${saldo > 0 ? "text-primary" : "text-foreground"}`}>
                    {usd(saldo)}
                  </span>
                </div>
              </div>

              <div className="flex flex-col gap-2 rounded-2xl bg-surface-muted/70 p-3 sm:p-3.5 text-sm">
                <span className="text-xs font-semibold uppercase tracking-wide text-muted">Desglose</span>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted">Tipo de venta</span>
                  <span className="font-medium text-foreground">{TIPO_VENTA_LABELS[pedido.tipo_venta]}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted">Precio unitario</span>
                  <span className="font-medium text-foreground">{usd(pedido.precio_unitario_usd)}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted">Subtotal</span>
                  <span className="font-medium text-foreground">{usd(pedido.subtotal_usd)}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted">Descuento</span>
                  <span className="font-medium text-foreground">− {usd(pedido.descuento_usd)}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted">IVA incluido ({pedido.iva_pct}%)</span>
                  <span className="font-medium text-foreground">{usd(pedido.iva_usd)}</span>
                </div>
                {pedido.recargo_mora_usd > 0 ? (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-muted">Recargo por mora</span>
                    <span className="font-medium text-danger">{usd(pedido.recargo_mora_usd)}</span>
                  </div>
                ) : null}
              </div>
            </Card>
          ) : null}

          {puedeAprobar || puedeEntregar || puedeCobrar ? (
            <div className="flex flex-col gap-2">
              {puedeAprobar ? (
                <Button
                  size="lg"
                  variant="success"
                  fullWidth
                  disabled={procesando}
                  onClick={() => cambiarEstado("evaluado", { supervisor_id: user.role === "supervisor" ? user.id : pedido.supervisor_id })}
                >
                  <CheckCircle2 className="h-5 w-5" aria-hidden />
                  Aprobar pedido
                </Button>
              ) : puedeEntregar ? (
                <Button
                  size="lg"
                  fullWidth
                  disabled={procesando}
                  onClick={() => {
                    if (esGerencia) {
                      setErrorEntrega(null);
                      setModal("entregar");
                      return;
                    }
                    void entregar();
                  }}
                >
                  <PackageCheck className="h-5 w-5" aria-hidden />
                  Registrar entrega
                </Button>
              ) : puedeCobrar ? (
                <Button size="lg" fullWidth onClick={() => setModal("cobrar")}>
                  <CreditCard className="h-5 w-5" aria-hidden />
                  Cobrar saldo ({usd(saldo)})
                </Button>
              ) : null}
            </div>
          ) : null}
        </div>

        <div className="flex flex-col gap-5 lg:col-span-7">
          {verMontos ? (
            <section className="flex flex-col gap-2">
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="text-lg font-semibold text-foreground">Pagos</h2>
                <span className="text-xs text-muted">
                  {cobros.length === 0
                    ? "Sin pagos todavía"
                    : `${cobros.length} ${cobros.length === 1 ? "pago" : "pagos"}`}
                </span>
              </div>

              <PedidoCobrosList
                pedido={pedido}
                cobros={cobros}
                nombrePerfil={nombrePerfil}
                editaCobros={editaCobros}
                verificaCobros={verificaCobros}
                onEditarCobro={(c) => setCobroParaEditar(c)}
                onAlternarVerificado={(c) => void alternarVerificacionCobro(c.id, c.verificado)}
                mostrarTodos={pagosExpandidosPara === id}
                onToggleMostrarTodos={() =>
                  setPagosExpandidosPara((prev) => (prev === id ? null : id))
                }
              />
            </section>
          ) : null}

          <PedidoHistorialTimeline
            historial={historial}
            nombrePerfil={nombrePerfil}
          />
        </div>
      </div>

      <ModalRechazarPedido
        open={modal === "rechazar"}
        motivo={motivo}
        onMotivoChange={setMotivo}
        onConfirm={() => cambiarEstado("rechazado", { motivo: motivo || null })}
        onClose={() => setModal(null)}
        procesando={procesando}
      />

      <ModalEntregarPedido
        open={modal === "entregar"}
        supervisorId={supervisorEntregaId}
        supervisores={supervisores}
        error={errorEntrega}
        onSupervisorChange={(val) => {
          setSupervisorEntregaId(val);
          setErrorEntrega(null);
        }}
        onConfirm={() => void entregar()}
        onClose={() => setModal(null)}
        procesando={procesando}
      />

      <ModalCancelarPedido
        open={modal === "cancelar"}
        motivo={motivo}
        onMotivoChange={setMotivo}
        onConfirm={() => cambiarEstado("cancelado", { motivo: motivo || null })}
        onClose={() => setModal(null)}
        procesando={procesando}
      />

      <ModalEditarDescuento
        open={modal === "descuento"}
        descuento={nuevoDescuento}
        descuentoActual={pedido.descuento_usd}
        onDescuentoChange={setNuevoDescuento}
        onConfirm={() => void guardarDescuento()}
        onClose={() => setModal(null)}
        procesando={procesando}
      />

      <Modal open={modal === "cobrar"} titulo="Registrar cobro" onClose={() => setModal(null)}>
        <CobroForm
          pedidos={[pedido]}
          pedidoIdInicial={pedido.id}
          nombreCliente={() => cliente?.nombre ?? "Cliente"}
          onGuardado={() => {
            setModal(null);
            void cargar();
          }}
        />
      </Modal>

      <Modal
        open={Boolean(cobroParaEditar)}
        titulo="Editar cobro"
        onClose={() => setCobroParaEditar(null)}
      >
        {cobroParaEditar ? (
          <CobroForm
            pedidos={[pedido]}
            cobroInicial={cobroParaEditar}
            nombreCliente={() => cliente?.nombre ?? "Cliente"}
            onGuardado={() => {
              setCobroParaEditar(null);
              void cargar();
            }}
            onCancelar={() => setCobroParaEditar(null)}
          />
        ) : null}
      </Modal>

      <ModalEliminarPedido
        open={modal === "eliminar_pedido_confirm"}
        pedidoId={pedido.id}
        clienteNombre={cliente?.nombre ?? "Cliente"}
        error={errorEliminar}
        onConfirm={() => void confirmarEliminarPedido(() => router.push("/pedidos"))}
        onClose={() => setModal(null)}
        eliminando={eliminando}
      />
    </div>
  );
}
