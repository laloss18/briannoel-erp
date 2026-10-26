import type { Tone } from "@/lib/labels";
import type { Cliente, Cobro, Pedido, Profile, StockVehiculo } from "@/types";

export interface ItemAtencion {
  id: string;
  titulo: string;
  descripcion: string;
  tone: Tone;
  href: string;
  count: number;
}

export interface DatosAtencion {
  pedidos: Pedido[];
  cobros: Cobro[];
  stock?: StockVehiculo[];
  clientes: Cliente[];
}

export function calcularAtencion(user: Profile, datos: DatosAtencion): ItemAtencion[] {
  const items: ItemAtencion[] = [];
  const pedidosActivos = datos.pedidos.filter((p) => p.deleted_at === null);
  const cobrosActivos = datos.cobros.filter((c) => c.deleted_at === null);

  switch (user.role) {
    case "promotor": {
      // 1. Pedidos con deuda vencida de sus clientes
      const pedidosVencidos = pedidosActivos.filter(
        (p) => p.promotor_id === user.id && p.deuda_estado === "vencido",
      );
      if (pedidosVencidos.length > 0) {
        items.push({
          id: "pedidos-vencidos",
          titulo: "Pedidos con mora",
          descripcion: `${pedidosVencidos.length} ${pedidosVencidos.length === 1 ? "pedido tiene" : "pedidos tienen"} cobro vencido`,
          tone: "danger",
          href: "/pedidos?estado=todos",
          count: pedidosVencidos.length,
        });
      }
      break;
    }

    case "supervisor": {
      // 1. Pedidos por evaluar (captados)
      const porEvaluar = pedidosActivos.filter((p) => p.estado === "captado");
      if (porEvaluar.length > 0) {
        items.push({
          id: "pedidos-por-evaluar",
          titulo: "Pedidos por evaluar",
          descripcion: `${porEvaluar.length} ${porEvaluar.length === 1 ? "pedido requiere" : "pedidos requieren"} tu aprobación`,
          tone: "warning",
          href: "/pedidos?estado=captado",
          count: porEvaluar.length,
        });
      }

      // 2. Pedidos evaluados pendientes de entrega
      const porEntregar = pedidosActivos.filter((p) => p.estado === "evaluado");
      if (porEntregar.length > 0) {
        items.push({
          id: "pedidos-por-entregar",
          titulo: "Pedidos por entregar",
          descripcion: `${porEntregar.length} ${porEntregar.length === 1 ? "pedido listo" : "pedidos listos"} para despacho`,
          tone: "info",
          href: "/pedidos?estado=evaluado",
          count: porEntregar.length,
        });
      }
      break;
    }

    case "cobrador": {
      // Pedidos vencidos asignados a este cobrador
      const vencidosAsignados = pedidosActivos.filter(
        (p) => p.cobrador_asignado_id === user.id && p.deuda_estado === "vencido",
      );
      if (vencidosAsignados.length > 0) {
        items.push({
          id: "cobros-vencidos",
          titulo: "Cobros en mora asignados",
          descripcion: `${vencidosAsignados.length} ${vencidosAsignados.length === 1 ? "deuda vencida requiere" : "deudas vencidas requieren"} gestión prioritaria`,
          tone: "danger",
          href: "/pedidos?estado=todos",
          count: vencidosAsignados.length,
        });
      }
      break;
    }

    case "admin":
    case "owner": {
      // 1. Cobros sin verificar
      const sinVerificar = cobrosActivos.filter((c) => !c.verificado);
      if (sinVerificar.length > 0) {
        items.push({
          id: "cobros-sin-verificar",
          titulo: "Cobros por verificar",
          descripcion: `${sinVerificar.length} ${sinVerificar.length === 1 ? "cobro requiere" : "cobros requieren"} conciliación contable`,
          tone: "warning",
          href: "/cobros?verificado=no",
          count: sinVerificar.length,
        });
      }

      // 2. Pedidos captados sin evaluar
      const captados = pedidosActivos.filter((p) => p.estado === "captado");
      if (captados.length > 0) {
        items.push({
          id: "pedidos-por-evaluar",
          titulo: "Pedidos por evaluar",
          descripcion: `${captados.length} ${captados.length === 1 ? "pedido espera" : "pedidos esperan"} evaluación comercial`,
          tone: "info",
          href: "/pedidos?estado=captado",
          count: captados.length,
        });
      }

      // 3. Cartera en mora global
      const deudasVencidas = pedidosActivos.filter((p) => p.deuda_estado === "vencido");
      if (deudasVencidas.length > 0) {
        items.push({
          id: "deudas-vencidas",
          titulo: "Cartera en mora",
          descripcion: `${deudasVencidas.length} ${deudasVencidas.length === 1 ? "pedido vencido" : "pedidos vencidos"} en la cartera`,
          tone: "danger",
          href: "/pedidos?estado=todos",
          count: deudasVencidas.length,
        });
      }
      break;
    }
  }

  return items;
}
