"use client";

import { useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  Ban,
  ChevronRight,
  CreditCard,
  FileWarning,
  Pencil,
  ShoppingCart,
  Trash2,
} from "lucide-react";
import { CardMenu } from "@/components/ui/action-menu";
import { FotoMiniatura } from "@/components/clientes/foto-miniatura";
import { ClienteInfoHeader } from "@/components/clientes/cliente-info-header";
import { PagoRecibidoCard } from "@/components/clientes/pago-recibido-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Modal } from "@/components/ui/modal";
import { PageHeader } from "@/components/ui/page-header";
import { LoadingScreen } from "@/components/ui/spinner";
import { fecha, numero, usd } from "@/lib/format";
import { idCorto } from "@/lib/pedidos";
import {
  DEUDA_ESTADO_LABELS,
  DEUDA_ESTADO_TONE,
  TIPO_VENTA_LABELS,
} from "@/lib/labels";
import {
  puedeEditarCliente,
  puedeEliminarCliente,
  puedeRegistrarCobroCliente,
} from "@/lib/permisos";
import { useSession } from "@/lib/session/session-provider";
import { useClienteDetalle } from "@/lib/hooks/use-cliente-detalle";
import { saldoPendienteUsd } from "@/types";

const PEDIDOS_VISIBLES: readonly string[] = ["cancelado", "rechazado"];
const PAGOS_VISIBLES = 3;

export default function ClienteDetallePage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const { user } = useSession();
  const router = useRouter();

  const [modalEliminar, setModalEliminar] = useState(false);
  const [modalPagos, setModalPagos] = useState(false);
  const [expandirPedidos, setExpandirPedidos] = useState(false);

  const {
    cliente,
    pedidosCliente,
    cobrosCliente,
    rutaCompleta,
    resumen,
    score,
    verMontos,
    accesoPermitido,
    eliminando,
    errorEliminar,
    eliminarCliente,
  } = useClienteDetalle(id, user);

  const totalCobrado = useMemo(
    () => cobrosCliente.reduce((s, c) => s + c.monto_usd, 0),
    [cobrosCliente],
  );

  if (!user) return <LoadingScreen />;
  if (cliente === undefined) return <LoadingScreen label="Cargando cliente…" />;

  if (cliente === null) {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader title="Cliente" />
        <EmptyState
          icon={FileWarning}
          title="Cliente no encontrado"
          description="Es posible que se haya eliminado o que el enlace sea incorrecto."
          action={<Button onClick={() => router.push("/clientes")}>Volver a clientes</Button>}
        />
      </div>
    );
  }

  if (!accesoPermitido) {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader title="Cliente" />
        <EmptyState
          icon={Ban}
          title="No puedes ver este cliente"
          description="Este cliente no forma parte de tu cartera."
          action={<Button onClick={() => router.push("/clientes")}>Volver a clientes</Button>}
        />
      </div>
    );
  }

  const puedeEditar = puedeEditarCliente(user.role, user.id, cliente);
  const puedeEliminar = puedeEliminarCliente(user.role);
  const puedeCobrar = puedeRegistrarCobroCliente(user.role);

  const pedidosFiltrados = expandirPedidos
    ? pedidosCliente
    : pedidosCliente.filter((p) => !PEDIDOS_VISIBLES.includes(p.estado));

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title={cliente.nombre}
        subtitle={rutaCompleta}
        action={
          puedeEditar || puedeEliminar ? (
            <div className="flex items-center gap-1">
              {puedeEditar ? (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => router.push(`/clientes/${id}/editar`)}
                >
                  <Pencil className="h-4 w-4" aria-hidden />
                  Editar
                </Button>
              ) : null}
              {puedeEliminar ? (
                <CardMenu
                  items={[
                    {
                      key: "eliminar",
                      label: "Eliminar",
                      icon: Trash2,
                      tone: "danger",
                      ariaLabel: "Eliminar cliente",
                      onSelect: () => setModalEliminar(true),
                    },
                  ]}
                />
              ) : null}
            </div>
          ) : null
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="flex flex-col gap-4 lg:col-span-5 lg:sticky lg:top-20">
          <ClienteInfoHeader
            cliente={cliente}
            score={score}
            resumen={resumen ?? { pedidos: 0, deudaUsd: 0, deudaEstado: null }}
            verMontos={verMontos}
          />

          <div className="flex gap-2">
            <Button
              variant="secondary"
              className="flex-1 whitespace-nowrap"
              onClick={() => router.push("/pedidos/nuevo")}
            >
              <ShoppingCart className="h-4 w-4" aria-hidden />
              Nuevo pedido
            </Button>
            {puedeCobrar && (resumen?.deudaUsd ?? 0) > 0 ? (
              <Button className="flex-1 whitespace-nowrap" onClick={() => router.push("/cobros")}>
                <CreditCard className="h-4 w-4" aria-hidden />
                Cobrar
              </Button>
            ) : null}
          </div>

          {cliente.foto_identidad || cliente.foto_cliente ? (
            <section className="flex flex-col gap-2">
              <h2 className="text-lg font-semibold text-foreground">Fotos</h2>
              <div className="flex gap-3">
                {cliente.foto_identidad ? (
                  <div className="flex flex-1 flex-col items-center gap-1">
                    <FotoMiniatura path={cliente.foto_identidad} className="h-28 w-full" />
                    <span className="text-xs text-muted">Cédula / RIF</span>
                  </div>
                ) : null}
                {cliente.foto_cliente ? (
                  <div className="flex flex-1 flex-col items-center gap-1">
                    <FotoMiniatura path={cliente.foto_cliente} className="h-28 w-full" />
                    <span className="text-xs text-muted">Fachada / Local</span>
                  </div>
                ) : null}
              </div>
            </section>
          ) : null}
        </div>

        <div className="flex flex-col gap-5 lg:col-span-7">
          <section className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-foreground">Historial de pedidos</h2>
              <span className="text-xs text-muted">
                {pedidosCliente.length} {pedidosCliente.length === 1 ? "pedido" : "pedidos"}
              </span>
            </div>

            {pedidosCliente.length === 0 ? (
              <EmptyState
                title="Sin pedidos"
                description="Este cliente aún no tiene pedidos registrados."
              />
            ) : (
              <div className="flex flex-col gap-2">
                <ul className="flex flex-col gap-2">
                  {pedidosFiltrados.map((p) => {
                    const saldo = saldoPendienteUsd(p);
                    const entregado = Boolean(p.fecha_entrega);
                    const esPagado = p.deuda_estado === "pagado" || (p.estado === "pagado_total" && saldo <= 0);

                    return (
                      <li key={p.id}>
                        <Link
                          href={`/pedidos/${p.id}`}
                          className="block transition-[transform,box-shadow,border-color] duration-160 ease-out hover:shadow-card hover:border-border-strong active:scale-[0.985]"
                        >
                          <Card className="flex flex-col gap-2.5 p-3.5 bg-surface">
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex flex-col min-w-0">
                                <span className="font-mono text-xs font-bold text-foreground">
                                  {idCorto(p.id)}
                                </span>
                                <span className="text-xs text-muted">
                                  {fecha(p.created_at || p.fecha_pedido)}
                                </span>
                              </div>
                              <div className="flex flex-col items-end shrink-0">
                                <span className="text-sm font-bold text-foreground">
                                  {numero(p.cantidad)} cajas
                                </span>
                                {verMontos ? (
                                  <span className="text-xs font-semibold text-muted">
                                    {usd(p.monto_total_usd)}
                                  </span>
                                ) : null}
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-border/40">
                              <Badge tone={p.tipo_venta === "credito" ? "info" : "neutral"} size="sm">
                                {TIPO_VENTA_LABELS[p.tipo_venta]}
                              </Badge>
                              <Badge tone={entregado ? "success" : "info"} size="sm">
                                {entregado ? "Entregado" : "Por entregar"}
                              </Badge>
                              <Badge
                                tone={esPagado ? "success" : DEUDA_ESTADO_TONE[p.deuda_estado]}
                                size="sm"
                              >
                                {esPagado ? "Pagado" : DEUDA_ESTADO_LABELS[p.deuda_estado]}
                              </Badge>
                              <ChevronRight className="ml-auto h-4 w-4 text-muted shrink-0" />
                            </div>
                          </Card>
                        </Link>
                      </li>
                    );
                  })}
                </ul>

                {pedidosCliente.some((p) => PEDIDOS_VISIBLES.includes(p.estado)) ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    fullWidth
                    onClick={() => setExpandirPedidos((v) => !v)}
                  >
                    {expandirPedidos ? "Ocultar cancelados/rechazados" : "Ver todos (incluye cancelados)"}
                  </Button>
                ) : null}
              </div>
            )}
          </section>

          {verMontos ? (
            <section className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold text-foreground">Pagos recibidos</h2>
                <span className="text-xs text-muted">
                  Total cobrado: <strong className="text-foreground">{usd(totalCobrado)}</strong>
                </span>
              </div>

              {cobrosCliente.length === 0 ? (
                <EmptyState
                  title="Sin pagos"
                  description="Aún no se han registrado cobros de este cliente."
                />
              ) : (
                <div className="flex flex-col gap-2">
                  <ul className="flex flex-col gap-2">
                    {cobrosCliente.slice(0, PAGOS_VISIBLES).map((c) => (
                      <li key={c.id}>
                        <PagoRecibidoCard cobro={c} />
                      </li>
                    ))}
                  </ul>
                  {cobrosCliente.length > PAGOS_VISIBLES ? (
                    <Button variant="secondary" fullWidth onClick={() => setModalPagos(true)}>
                      Ver todos ({cobrosCliente.length} pagos)
                    </Button>
                  ) : null}
                </div>
              )}
            </section>
          ) : null}
        </div>
      </div>

      <Modal open={modalEliminar} titulo="Eliminar cliente" onClose={() => setModalEliminar(false)}>
        <div className="flex flex-col gap-4">
          <p className="text-sm text-foreground">
            Vas a eliminar a <span className="font-semibold">{cliente.nombre}</span>. Esta acción no
            se puede deshacer.
          </p>
          {errorEliminar ? (
            <p className="rounded-xl bg-danger-soft p-3 text-sm text-danger">{errorEliminar}</p>
          ) : null}
          <div className="flex gap-3">
            <Button
              variant="secondary"
              className="flex-1"
              onClick={() => setModalEliminar(false)}
              disabled={eliminando}
            >
              Cancelar
            </Button>
            <Button
              variant="danger"
              className="flex-1"
              disabled={eliminando}
              onClick={() => void eliminarCliente(() => router.push("/clientes"))}
            >
              Sí, eliminar
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        open={modalPagos}
        titulo={`Pagos de ${cliente.nombre}`}
        onClose={() => setModalPagos(false)}
      >
        <div className="flex flex-col gap-3 max-h-[70vh] overflow-y-auto pr-1">
          <div className="flex items-center justify-between pb-2 border-b border-border/50 text-sm">
            <span className="text-muted">Total cobrado:</span>
            <span className="font-bold text-success text-base">{usd(totalCobrado)}</span>
          </div>
          <ul className="flex flex-col gap-2">
            {cobrosCliente.map((c) => (
              <li key={c.id}>
                <PagoRecibidoCard cobro={c} />
              </li>
            ))}
          </ul>
        </div>
      </Modal>
    </div>
  );
}
