import type { Cliente, Cobro, Pedido, Profile, VisitaProgramada } from "@/types";
import { saldoPendienteUsd } from "@/types";
import { numero, usd } from "./format";

export interface HomeData {
  clientes: Cliente[];
  pedidos: Pedido[];
  cobros: Cobro[];
  visitas: VisitaProgramada[];
}

export interface StatItem {
  label: string;
  value: string;
}

function esHoy(iso: string | null): boolean {
  if (!iso) return false;
  const d = new Date(iso);
  const now = new Date();
  return (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  );
}

function vivos<T extends { deleted_at: string | null }>(items: T[]): T[] {
  return items.filter((item) => item.deleted_at === null);
}

export function resumenParaPerfil(perfil: Profile, data: HomeData): StatItem[] {
  const clientes = vivos(data.clientes);
  const pedidos = vivos(data.pedidos);
  const visitas = vivos(data.visitas);
  const cobros = data.cobros;

  switch (perfil.role) {
    case "promotor": {
      const mios = pedidos.filter((p) => p.promotor_id === perfil.id);
      const captados = mios.filter((p) => p.estado === "captado").length;
      const conDeuda = mios.filter((p) => saldoPendienteUsd(p) > 0).length;
      const activoHoy = mios.some((p) => esHoy(p.fecha_pedido));
      return [
        { label: "Mis clientes", value: numero(clientes.filter((c) => c.user_id === perfil.id).length) },
        { label: "Pedidos captados", value: numero(captados) },
        { label: "Con deuda", value: numero(conDeuda) },
        { label: "Asistencia hoy", value: activoHoy ? "Activa" : "Sin registros" },
      ];
    }
    case "cobrador": {
      const mios = pedidos.filter(
        (p) => p.deuda_estado === "vencido" && p.cobrador_asignado_id === perfil.id,
      );
      const conSaldo = mios.filter((p) => saldoPendienteUsd(p) > 0);
      const clientesIds = new Set(mios.map((p) => p.cliente_id));
      const porCobrar = conSaldo.reduce((s, p) => s + saldoPendienteUsd(p), 0);
      const visitasHoy = visitas.filter(
        (v) => v.estado === "programada" && esHoy(v.fecha_programada),
      ).length;
      return [
        { label: "Mi cartera", value: numero(clientesIds.size) },
        { label: "Visitas de hoy", value: numero(visitasHoy) },
        { label: "Por cobrar", value: usd(porCobrar) },
        { label: "Vencidos", value: numero(conSaldo.length) },
      ];
    }
    case "supervisor": {
      const porEvaluar = pedidos.filter((p) => p.estado === "captado").length;
      const enRuta = pedidos.filter(
        (p) => p.estado === "evaluado" || p.estado === "entregado",
      ).length;
      const vencidos = pedidos.filter((p) => p.deuda_estado === "vencido");
      const vencidoTotal = vencidos.reduce((s, p) => s + saldoPendienteUsd(p), 0);
      const cobradoHoy = cobros
        .filter((c) => esHoy(c.fecha_cobro))
        .reduce((s, c) => s + c.monto_usd, 0);
      return [
        { label: "Por evaluar", value: numero(porEvaluar) },
        { label: "En ruta", value: numero(enRuta) },
        { label: "Cartera vencida", value: usd(vencidoTotal) },
        { label: "Cobrado hoy", value: usd(cobradoHoy) },
      ];
    }
    default: {
      const ventasHoy = pedidos
        .filter(
          (p) =>
            esHoy(p.fecha_pedido) && p.estado !== "rechazado" && p.estado !== "cancelado",
        )
        .reduce((s, p) => s + p.monto_total_usd, 0);
      const cobradoHoy = cobros
        .filter((c) => esHoy(c.fecha_cobro))
        .reduce((s, c) => s + c.monto_usd, 0);
      return [
        { label: "Ventas de hoy", value: usd(ventasHoy) },
        { label: "Cobrado hoy", value: usd(cobradoHoy) },
        { label: "Clientes activos", value: numero(clientes.filter((c) => c.activo).length) },
        { label: "Por evaluar", value: numero(pedidos.filter((p) => p.estado === "captado").length) },
      ];
    }
  }
}
