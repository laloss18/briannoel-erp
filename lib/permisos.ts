import type { Cliente, Pedido, Role } from "@/types";

/** Supervisor, admin y owner tienen visión global de clientes. */
export function esGestionClientes(role: Role): boolean {
  return role === "supervisor" || role === "admin" || role === "owner";
}

export function puedeVerTodosClientes(role: Role): boolean {
  return esGestionClientes(role);
}

/** Aplica la misma visibilidad que la RLS `clientes_read_by_role`.
 * El cobrador ve los clientes con al menos un pedido vencido asignado a él
 * (la cartera es por pedido moroso, nunca por cliente). */
export function filtrarClientes(
  role: Role,
  userId: string,
  clientes: Cliente[],
  pedidos: Pedido[] = [],
): Cliente[] {
  if (puedeVerTodosClientes(role)) return clientes;
  if (role === "promotor") return clientes.filter((c) => c.user_id === userId);
  if (role === "cobrador") {
    const ids = new Set(
      pedidos
        .filter((p) => p.deuda_estado === "vencido" && p.cobrador_asignado_id === userId)
        .map((p) => p.cliente_id),
    );
    return clientes.filter((c) => ids.has(c.id));
  }
  return [];
}

export function puedeVerCliente(
  role: Role,
  userId: string,
  cliente: Cliente,
  pedidos: Pedido[] = [],
): boolean {
  if (puedeVerTodosClientes(role)) return true;
  if (role === "promotor") return cliente.user_id === userId;
  if (role === "cobrador") {
    return pedidos.some(
      (p) =>
        p.cliente_id === cliente.id &&
        p.deuda_estado === "vencido" &&
        p.cobrador_asignado_id === userId,
    );
  }
  return false;
}

/** La RLS permite insertar a promotor y gestión; no al cobrador. */
export function puedeCapturarCliente(role: Role): boolean {
  return role === "promotor" || esGestionClientes(role);
}

export function puedeEditarCliente(role: Role, userId: string, cliente: Cliente): boolean {
  if (esGestionClientes(role)) return true;
  if (role === "promotor") return cliente.user_id === userId;
  return false;
}

/** Eliminación (soft-delete) de un cliente: solo dueño y administradores. */
export function puedeEliminarCliente(role: Role): boolean {
  return role === "owner" || role === "admin";
}

/** Límite de crédito y score crediticio (US-1.2 supervisión / US-1.4 dueño). */
export function puedeGestionarCredito(role: Role): boolean {
  return esGestionClientes(role);
}

export function puedeAsignarCobrador(role: Role): boolean {
  return esGestionClientes(role);
}

/** Regla 6: el promotor nunca ve montos ni historial de cobros. */
export function puedeVerMontos(role: Role): boolean {
  return role !== "promotor";
}

export function puedeRegistrarCobroCliente(role: Role): boolean {
  return role === "cobrador" || esGestionClientes(role);
}

/** Edición de un cobro registrado: solo dueño y administradores (ADR-24). */
export function puedeEditarCobro(role: Role): boolean {
  return role === "owner" || role === "admin";
}

/** Verificación manual (constatación en el banco de la empresa): solo dueño y administradores. */
export function puedeVerificarCobro(role: Role): boolean {
  return role === "owner" || role === "admin";
}

/* ------------------------------- Pedidos -------------------------------- */

export function puedeCrearPedido(role: Role): boolean {
  return role === "promotor" || esGestionClientes(role);
}

export function puedeVerTodosPedidos(role: Role): boolean {
  return esGestionClientes(role);
}

/** Visibilidad de pedidos equivalente a `pedidos_read_by_role`.
 * El cobrador solo ve los pedidos vencidos (morosos) asignados a él. */
export function filtrarPedidos(role: Role, userId: string, pedidos: Pedido[]): Pedido[] {
  if (puedeVerTodosPedidos(role)) return pedidos;
  if (role === "promotor") return pedidos.filter((p) => p.promotor_id === userId);
  if (role === "cobrador") {
    return pedidos.filter(
      (p) => p.deuda_estado === "vencido" && p.cobrador_asignado_id === userId,
    );
  }
  return [];
}

export function puedeVerPedido(role: Role, userId: string, pedido: Pedido): boolean {
  if (puedeVerTodosPedidos(role)) return true;
  if (role === "promotor") return pedido.promotor_id === userId;
  if (role === "cobrador") {
    return pedido.deuda_estado === "vencido" && pedido.cobrador_asignado_id === userId;
  }
  return false;
}

/** Evaluación (aprobar/rechazar) y confirmación de supervisor. */
export function puedeEvaluarPedido(role: Role): boolean {
  return esGestionClientes(role);
}

/** Entrega de mercadería (US-2.3). */
export function puedeEntregarPedido(role: Role): boolean {
  return role === "cobrador" || esGestionClientes(role);
}

/** Cancelación administrativa/empresarial. */
export function puedeCancelarPedido(role: Role): boolean {
  return esGestionClientes(role);
}

/** Descuento manual por pago en USD (US-3.3). */
export function puedeEditarDescuento(role: Role): boolean {
  return esGestionClientes(role);
}

/**
 * Edición de datos del pedido (cantidad, precio, IVA, fechas, plazo, supervisor)
 * para corregir capturas erróneas. El promotor solo los suyos; el cobrador no.
 */
export function puedeEditarPedido(role: Role, userId: string, pedido: Pedido): boolean {
  if (esGestionClientes(role)) return true;
  if (role === "promotor") return pedido.promotor_id === userId;
  return false;
}

/** Eliminación (soft-delete) de un pedido: solo dueño y administradores. */
export function puedeEliminarPedido(role: Role): boolean {
  return role === "owner" || role === "admin";
}

/* -------------------------------- Stock --------------------------------- */

export function puedeGestionarStock(role: Role): boolean {
  return role === "supervisor" || role === "admin" || role === "owner";
}

/* --------------------------- Tasa y Precios ---------------------------- */

/** Edición o registro de la tasa de cambio del día (solo owner y admin). */
export function puedeEditarTasa(role: Role): boolean {
  return role === "owner" || role === "admin";
}

/** Edición de precios base de productos (solo owner y admin). */
export function puedeEditarPrecios(role: Role): boolean {
  return role === "owner" || role === "admin";
}
