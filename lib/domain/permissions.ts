import type { Customer, Order, Role } from "@/types";

/** Supervisors, admins, and owners have full cross-zone customer visibility. */
export function isCustomerManagementRole(role: Role): boolean {
  return role === "supervisor" || role === "admin" || role === "owner";
}

export function canViewAllCustomers(role: Role): boolean {
  return isCustomerManagementRole(role);
}

/**
 * Mirrors the `clientes_read_by_role` RLS policy.
 * Collectors only see customers who have at least one overdue order assigned to them (ADR-25).
 */
export function filterVisibleCustomers(
  role: Role,
  userId: string,
  customers: Customer[],
  orders: Order[] = [],
): Customer[] {
  if (canViewAllCustomers(role)) return customers;
  if (role === "promotor") return customers.filter((c) => c.user_id === userId);
  if (role === "cobrador") {
    const assignedCustomerIds = new Set(
      orders
        .filter((o) => o.deuda_estado === "vencido" && o.cobrador_asignado_id === userId)
        .map((o) => o.cliente_id),
    );
    return customers.filter((c) => assignedCustomerIds.has(c.id));
  }
  return [];
}

export function canViewCustomer(
  role: Role,
  userId: string,
  customer: Customer,
  orders: Order[] = [],
): boolean {
  if (canViewAllCustomers(role)) return true;
  if (role === "promotor") return customer.user_id === userId;
  if (role === "cobrador") {
    return orders.some(
      (o) =>
        o.cliente_id === customer.id &&
        o.deuda_estado === "vencido" &&
        o.cobrador_asignado_id === userId,
    );
  }
  return false;
}

/** RLS allows promoters and management roles to register new customers; collectors cannot. */
export function canCreateCustomer(role: Role): boolean {
  return role === "promotor" || isCustomerManagementRole(role);
}

export function canEditCustomer(role: Role, userId: string, customer: Customer): boolean {
  if (isCustomerManagementRole(role)) return true;
  if (role === "promotor") return customer.user_id === userId;
  return false;
}

/** Soft-deletion of a customer is restricted to owners and admins. */
export function canDeleteCustomer(role: Role): boolean {
  return role === "owner" || role === "admin";
}

/** Credit limit and credit score management (US-1.2 / US-1.4). */
export function canManageCredit(role: Role): boolean {
  return isCustomerManagementRole(role);
}

export function canAssignCollector(role: Role): boolean {
  return isCustomerManagementRole(role);
}

/** Bulk collector portfolio assignment is restricted to owners and admins. */
export function canManageCollectorPortfolio(role: Role): boolean {
  return role === "owner" || role === "admin";
}

/** Rule 6: Promoters never see monetary amounts or payment history. */
export function canViewAmounts(role: Role): boolean {
  return role !== "promotor";
}

export function canRegisterPayment(role: Role): boolean {
  return role === "cobrador" || isCustomerManagementRole(role);
}

export const canRegisterCustomerPayment = canRegisterPayment;

/** Editing or soft-deleting a recorded payment is restricted to owners and admins (ADR-24). */
export function canEditPayment(role: Role): boolean {
  return role === "owner" || role === "admin";
}

/** Manual bank verification of payments is restricted to owners and admins. */
export function canVerifyPayment(role: Role): boolean {
  return role === "owner" || role === "admin";
}

export function canCreateOrder(role: Role): boolean {
  return role === "promotor" || isCustomerManagementRole(role);
}

export function canViewAllOrders(role: Role): boolean {
  return isCustomerManagementRole(role);
}

/**
 * Mirrors the `pedidos_read_by_role` RLS policy.
 * Collectors only see overdue orders explicitly assigned to them (ADR-25).
 */
export function filterVisibleOrders(role: Role, userId: string, orders: Order[]): Order[] {
  if (canViewAllOrders(role)) return orders;
  if (role === "promotor") return orders.filter((o) => o.promotor_id === userId);
  if (role === "cobrador") {
    return orders.filter(
      (o) => o.deuda_estado === "vencido" && o.cobrador_asignado_id === userId,
    );
  }
  return [];
}

export function canViewOrder(role: Role, userId: string, order: Order): boolean {
  if (canViewAllOrders(role)) return true;
  if (role === "promotor") return order.promotor_id === userId;
  if (role === "cobrador") {
    return order.deuda_estado === "vencido" && order.cobrador_asignado_id === userId;
  }
  return false;
}

export function canEvaluateOrder(role: Role): boolean {
  return isCustomerManagementRole(role);
}

export function canDeliverOrder(role: Role): boolean {
  return role === "cobrador" || isCustomerManagementRole(role);
}

export function canCancelOrder(role: Role): boolean {
  return isCustomerManagementRole(role);
}

export function canEditDiscount(role: Role): boolean {
  return isCustomerManagementRole(role);
}

export function canEditOrder(role: Role, userId: string, order: Order): boolean {
  if (isCustomerManagementRole(role)) return true;
  if (role === "promotor") return order.promotor_id === userId;
  return false;
}

/** Manual order closing with residual balance forgiveness (ADR-38): restricted to owners and admins. */
export function canCloseOrderManually(role: Role): boolean {
  return role === "owner" || role === "admin";
}

export function canDeleteOrder(role: Role): boolean {
  return role === "owner" || role === "admin";
}

export function canManageStock(role: Role): boolean {
  return role === "supervisor" || role === "admin" || role === "owner";
}

export function canEditExchangeRate(role: Role): boolean {
  return role === "owner" || role === "admin";
}

export function canEditProductPrices(role: Role): boolean {
  return role === "owner" || role === "admin";
}

export const canManageCustomers = isCustomerManagementRole;
export const canEditPrices = canEditProductPrices;
export const filterOrdersByPermission = filterVisibleOrders;
export const filterCustomersByPermission = filterVisibleCustomers;
export const canManualCloseOrder = canCloseOrderManually;

export const esGestionClientes = isCustomerManagementRole;
export const puedeVerTodosClientes = canViewAllCustomers;
export const filtrarClientes = filterVisibleCustomers;
export const puedeVerCliente = canViewCustomer;
export const puedeCapturarCliente = canCreateCustomer;
export const puedeEditarCliente = canEditCustomer;
export const puedeEliminarCliente = canDeleteCustomer;
export const puedeGestionarCredito = canManageCredit;
export const puedeAsignarCobrador = canAssignCollector;
export const puedeGestionarCarteraCobradores = canManageCollectorPortfolio;
export const puedeVerMontos = canViewAmounts;
export const puedeRegistrarCobroCliente = canRegisterPayment;
export const puedeEditarCobro = canEditPayment;
export const puedeVerificarCobro = canVerifyPayment;
export const puedeCrearPedido = canCreateOrder;
export const puedeVerTodosPedidos = canViewAllOrders;
export const filtrarPedidos = filterVisibleOrders;
export const puedeVerPedido = canViewOrder;
export const puedeEvaluarPedido = canEvaluateOrder;
export const puedeEntregarPedido = canDeliverOrder;
export const puedeCancelarPedido = canCancelOrder;
export const puedeEditarDescuento = canEditDiscount;
export const puedeEditarPedido = canEditOrder;
export const puedeCerrarManualPedido = canCloseOrderManually;
export const puedeEliminarPedido = canDeleteOrder;
export const puedeGestionarStock = canManageStock;
export const puedeEditarTasa = canEditExchangeRate;
export const puedeEditarPrecios = canEditProductPrices;
