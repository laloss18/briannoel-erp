import type { Customer, Order, Payment, Role } from "@/types";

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

/** Returns are allowed for collectors on their orders and management roles (supervisor, admin, owner). */
export function canRegisterReturn(role: Role): boolean {
  return role === "cobrador" || isCustomerManagementRole(role);
}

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
  return role === "admin" || role === "owner";
}

/**
 * Mirrors the `pedidos_read_by_role` RLS policy (migration 0016).
 * - owner/admin: all orders
 * - supervisor: own orders (supervisor_id or promotor_id) + unassigned `captado` orders
 * - promotor: own captured orders
 * - cobrador: assigned overdue orders (ADR-25)
 * - almacen: evaluado/entregado orders
 */
export function filterVisibleOrders(role: Role, userId: string, orders: Order[]): Order[] {
  if (canViewAllOrders(role)) return orders;
  if (role === "supervisor") {
    return orders.filter(
      (o) =>
        o.supervisor_id === userId ||
        o.promotor_id === userId ||
        (o.estado === "captado" && !o.supervisor_id),
    );
  }
  if (role === "promotor") return orders.filter((o) => o.promotor_id === userId);
  if (role === "cobrador") {
    return orders.filter(
      (o) => o.deuda_estado === "vencido" && o.cobrador_asignado_id === userId,
    );
  }
  if (role === "almacen") {
    return orders.filter((o) => o.estado === "evaluado" || o.estado === "entregado");
  }
  return [];
}

export function canViewOrder(role: Role, userId: string, order: Order): boolean {
  if (canViewAllOrders(role)) return true;
  if (role === "supervisor") {
    return (
      order.supervisor_id === userId ||
      order.promotor_id === userId ||
      (order.estado === "captado" && !order.supervisor_id)
    );
  }
  if (role === "promotor") return order.promotor_id === userId;
  if (role === "cobrador") {
    return order.deuda_estado === "vencido" && order.cobrador_asignado_id === userId;
  }
  if (role === "almacen") {
    return order.estado === "evaluado" || order.estado === "entregado";
  }
  return false;
}

/**
 * Mirrors the `cobros_read_by_role` RLS policy (migration 0016).
 * Supervisors only see payments they collected (`supervisor_id` or `registrado_por`).
 */
export function filterVisiblePayments(
  role: Role,
  userId: string,
  payments: Payment[],
  visibleOrders: Order[] = [],
): Payment[] {
  if (role === "admin" || role === "owner") return payments;
  if (role === "supervisor") {
    return payments.filter((p) => p.supervisor_id === userId || p.registrado_por === userId);
  }
  if (role === "cobrador") {
    const orderIds = new Set(visibleOrders.map((o) => o.id));
    return payments.filter(
      (p) => p.cobrador_id === userId || p.registrado_por === userId || orderIds.has(p.pedido_id),
    );
  }
  return [];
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
  return role === "supervisor" || role === "almacen" || role === "admin" || role === "owner";
}

/** Multi-supervisor vehicle stock consultation, warehouse reconciliation (arqueo), and export: strictly owner and almacen. */
export function canAuditWarehouseStock(role: Role): boolean {
  return role === "owner" || role === "almacen";
}

export const canExportVehicleStock = canAuditWarehouseStock;

export function canEditExchangeRate(role: Role): boolean {
  return role === "owner" || role === "admin";
}

export function canEditProductPrices(role: Role): boolean {
  return role === "owner" || role === "admin";
}

/** Prize catalog & inventory management (ADR-44): owners, admins, and almacenista. */
export function canManagePrizesCatalog(role: Role): boolean {
  return role === "owner" || role === "admin" || role === "almacen";
}

/** Deleting a prize from the catalog: strictly owners and admins. */
export function canDeletePrize(role: Role): boolean {
  return role === "owner" || role === "admin";
}

/** Prize catalog read access: supervisors, warehouse staff, admins, and owners (promoters cannot see prize costs). */
export function canViewPrizesCatalog(role: Role): boolean {
  return role === "supervisor" || role === "almacen" || role === "admin" || role === "owner";
}

/** Discretionary prize concessions: restricted to owners and admins. */
export function canGrantPrizeConcession(role: Role): boolean {
  return role === "owner" || role === "admin";
}

/** Toggling prize mode on an existing order: restricted to owners and admins. */
export function canToggleOrderPrizeMode(role: Role): boolean {
  return role === "owner" || role === "admin";
}

/** Redeeming an eligible prize in stock: supervisors, admins, and owners. */
export function canRedeemPrize(role: Role): boolean {
  return role === "supervisor" || role === "admin" || role === "owner";
}

/** Revoking/annulling a prize redemption: restricted to owners and admins. */
export function canRevokePrizeRedemption(role: Role): boolean {
  return role === "owner" || role === "admin";
}
