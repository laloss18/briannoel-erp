"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { getDataProvider } from "@/lib/data";
import { puedeVerMontos, puedeVerPedido } from "@/lib/permisos";
import { esTerminal } from "@/lib/pedidos";
import { saldoPendienteUsd } from "@/types";
import type {
  Cliente,
  Cobro,
  EstadoPedido,
  Pedido,
  PedidoHistorial,
  Profile,
} from "@/types";

export type ModalTipo =
  | "evaluar"
  | "rechazar"
  | "entregar"
  | "cancelar"
  | "cobrar"
  | "descuento"
  | "asignar_cobrador"
  | "editar_cobro"
  | "eliminar_cobro_confirm"
  | "eliminar_pedido_confirm"
  | null;

export function usePedidoDetalle(id: string, user: Profile | null) {
  const [pedido, setPedido] = useState<Pedido | null | undefined>(undefined);
  const [cliente, setCliente] = useState<Cliente | null>(null);
  const [historial, setHistorial] = useState<PedidoHistorial[]>([]);
  const [cobros, setCobros] = useState<Cobro[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [procesando, setProcesando] = useState(false);
  const [modal, setModal] = useState<ModalTipo>(null);
  const [motivo, setMotivo] = useState("");
  const [nuevoDescuento, setNuevoDescuento] = useState("");
  const [nuevoCobradorId, setNuevoCobradorId] = useState("");
  const [supervisorEntregaId, setSupervisorEntregaId] = useState<string>("");
  const [cobroParaEditar, setCobroParaEditar] = useState<Cobro | null>(null);
  const [cobroParaEliminar, setCobroParaEliminar] = useState<Cobro | null>(null);
  const [pagosExpandidosPara, setPagosExpandidosPara] = useState<string | null>(null);
  const [eliminando, setEliminando] = useState(false);
  const [errorEliminar, setErrorEliminar] = useState<string | null>(null);

  const cargar = useCallback(() => {
    const provider = getDataProvider();
    return provider.listPedidos().then((p) => {
      const encontrado = p.find((x) => x.id === id) ?? null;
      setPedido(encontrado);
      if (encontrado) {
        setSupervisorEntregaId(encontrado.supervisor_id ?? "");
        return Promise.all([
          provider.getCliente(encontrado.cliente_id),
          provider.listHistorial(id),
          provider.listCobros(id),
          provider.listProfiles(),
        ]).then(([c, h, co, pr]) => {
          setCliente(c);
          setHistorial(h.sort((a, b) => (a.created_at < b.created_at ? 1 : -1)));
          setCobros(co.sort((a, b) => (a.fecha_cobro < b.fecha_cobro ? 1 : -1)));
          setProfiles(pr);
        });
      }
    });
  }, [id]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const nombrePerfil = useMemo(() => {
    const mapa = new Map(profiles.map((p) => [p.id, p.name]));
    return (pid: string | null) => (pid ? (mapa.get(pid) ?? "—") : "—");
  }, [profiles]);

  const cobradores = useMemo(() => profiles.filter((p) => p.role === "cobrador"), [profiles]);
  const supervisores = useMemo(() => profiles.filter((p) => p.role === "supervisor"), [profiles]);
  const esGerencia = user?.role === "owner" || user?.role === "admin";
  const verMontos = user ? puedeVerMontos(user.role) : false;
  const saldo = pedido ? saldoPendienteUsd(pedido) : 0;
  const terminal = pedido ? esTerminal(pedido.estado) : false;
  const accesoPermitido = Boolean(user && pedido && puedeVerPedido(user.role, user.id, pedido));

  async function cambiarEstado(
    estado: EstadoPedido,
    opciones?: { motivo?: string | null; supervisor_id?: string | null },
  ) {
    if (!user) return;
    setProcesando(true);
    try {
      await getDataProvider().cambiarEstadoPedido({
        pedido_id: id,
        estado,
        cambiado_por: user.id,
        motivo: opciones?.motivo ?? null,
        supervisor_id: opciones?.supervisor_id,
      });
      await cargar();
      setModal(null);
      setMotivo("");
    } finally {
      setProcesando(false);
    }
  }

  async function guardarDescuento() {
    if (!user) return;
    const desc = Number(nuevoDescuento);
    if (!Number.isFinite(desc) || desc < 0) return;
    setProcesando(true);
    try {
      await getDataProvider().updatePedido(id, { descuento_usd: desc });
      await cargar();
      setModal(null);
      setNuevoDescuento("");
    } finally {
      setProcesando(false);
    }
  }

  async function guardarCobrador(cobradorId?: string) {
    if (!user) return;
    const targetId = cobradorId !== undefined ? cobradorId : nuevoCobradorId;
    setProcesando(true);
    try {
      await getDataProvider().updatePedido(id, {
        cobrador_asignado_id: targetId || null,
      });
      await cargar();
      setModal(null);
      setNuevoCobradorId("");
    } finally {
      setProcesando(false);
    }
  }

  async function alternarVerificacionCobro(cobroId: string, actualVerificado: boolean) {
    if (!user) return;
    setProcesando(true);
    try {
      await getDataProvider().verificarCobro(cobroId, !actualVerificado, user.id);
      await cargar();
    } finally {
      setProcesando(false);
    }
  }

  async function confirmarEliminarCobro() {
    if (!cobroParaEliminar) return;
    setProcesando(true);
    try {
      await getDataProvider().deleteCobro(cobroParaEliminar.id);
      await cargar();
      setModal(null);
      setCobroParaEliminar(null);
    } finally {
      setProcesando(false);
    }
  }

  async function confirmarEliminarPedido(onDeleted: () => void) {
    if (!pedido) return;
    setEliminando(true);
    setErrorEliminar(null);
    try {
      await getDataProvider().deletePedido(pedido.id);
      setModal(null);
      onDeleted();
    } catch (e) {
      setErrorEliminar(e instanceof Error ? e.message : "Error al eliminar el pedido.");
    } finally {
      setEliminando(false);
    }
  }

  return {
    pedido,
    cliente,
    historial,
    cobros,
    profiles,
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
    nuevoCobradorId,
    setNuevoCobradorId,
    supervisorEntregaId,
    setSupervisorEntregaId,
    cobroParaEditar,
    setCobroParaEditar,
    cobroParaEliminar,
    setCobroParaEliminar,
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
    confirmarEliminarCobro,
    confirmarEliminarPedido,
  };
}
