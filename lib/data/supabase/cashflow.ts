import { generateUuid } from "@/lib/utils/uuid";
import type {
  AccountPayable,
  CashAccount,
  CashCategory,
  CashFlowMovement,
  Supplier,
  SupplierPayment,
} from "@/types";
import {
  createCajaCuentaInState,
  createCategoriaFlujoInState,
  createCuentaPorPagarInState,
  createFlujoCajaMovimientoInState,
  createProveedorInState,
  deleteCajaCuentaInState,
  deleteFlujoCajaMovimientoInState,
  listCajasCuentasInState,
  listCategoriasFlujoInState,
  listCuentasPorPagarInState,
  listFlujoCajaMovimientosInState,
  listPagosProveedoresInState,
  listProveedoresInState,
  registrarAbonoProveedorInState,
  registrarReembolsoClienteInState,
  registrarReembolsoGastoInState,
  registrarReembolsoProveedorInState,
  transferirEntreCajasInState,
  updateCajaCuentaInState,
  updateCategoriaFlujoInState,
  updateFlujoCajaEstadoInState,
  updateFlujoCajaMovimientoInState,
} from "../mock/cashflow";
import type {
  CashMovementInput,
  CreateCashAccountInput,
  CreateCategoryInput,
  CreatePayableInput,
  CreateSupplierInput,
  PaySupplierInput,
  RefundCustomerInput,
  RefundExpenseInput,
  RefundSupplierInput,
  TransferCashInput,
  UpdateCashAccountInput,
} from "../provider";
import type { SupabaseProviderHost } from "./types";

export async function listCashAccountsOp(host: SupabaseProviderHost): Promise<CashAccount[]> {
  await host.ensureInitialized();
  return listCajasCuentasInState(host);
}

export async function createCashAccountOp(
  host: SupabaseProviderHost,
  input: CreateCashAccountInput,
): Promise<CashAccount> {
  await host.ensureInitialized();
  const prevDefaults = host.cajas.filter((c) => c.es_predeterminada).map((c) => c.id);
  const prevFlowCount = host.flujoCaja.length;

  const account = await createCajaCuentaInState(host, input);
  await host.persistAndEnqueue("caja_cuenta", "create", account, input, 1);

  if (input.es_predeterminada) {
    for (const id of prevDefaults) {
      if (id === account.id) continue;
      const other = host.cajas.find((c) => c.id === id);
      if (other) {
        const ver = (other as CashAccount & { version?: number }).version ?? 1;
        await host.persistAndEnqueue("caja_cuenta", "update", other, { es_predeterminada: false }, ver);
      }
    }
  }

  if (host.flujoCaja.length > prevFlowCount) {
    const openingMov = host.flujoCaja[0];
    if (openingMov) {
      await host.persistAndEnqueue("flujo_caja", "create", openingMov, openingMov, 1);
    }
  }

  return account;
}

export async function updateCashAccountOp(
  host: SupabaseProviderHost,
  id: string,
  patch: UpdateCashAccountInput,
): Promise<CashAccount> {
  await host.ensureInitialized();
  const prevAcc = host.cajas.find((c) => c.id === id);
  const prevVersion = (prevAcc as (CashAccount & { version?: number }) | undefined)?.version ?? 1;
  const prevDefaults = host.cajas.filter((c) => c.es_predeterminada && c.id !== id).map((c) => c.id);
  const prevFlowCount = host.flujoCaja.length;

  const account = await updateCajaCuentaInState(host, id, patch);
  await host.persistAndEnqueue("caja_cuenta", "update", account, patch, prevVersion);

  if (patch.es_predeterminada) {
    for (const otherId of prevDefaults) {
      const other = host.cajas.find((c) => c.id === otherId);
      if (other) {
        const ver = (other as CashAccount & { version?: number }).version ?? 1;
        await host.persistAndEnqueue("caja_cuenta", "update", other, { es_predeterminada: false }, ver);
      }
    }
  }

  if (host.flujoCaja.length > prevFlowCount) {
    const adjustmentMov = host.flujoCaja[0];
    if (adjustmentMov) {
      await host.persistAndEnqueue("flujo_caja", "create", adjustmentMov, adjustmentMov, 1);
    }
  }

  return account;
}

export async function deleteCashAccountOp(host: SupabaseProviderHost, id: string): Promise<void> {
  await host.ensureInitialized();
  const target = host.cajas.find((c) => c.id === id);
  const prevVersion = (target as (CashAccount & { version?: number }) | undefined)?.version ?? 1;
  const wasDefault = Boolean(target?.es_predeterminada);

  await deleteCajaCuentaInState(host, id);
  await host.persistAndEnqueue("caja_cuenta", "delete", { id, version: prevVersion }, { id }, prevVersion);

  if (wasDefault) {
    const nextDefault = host.cajas.find((c) => c.es_predeterminada && c.id !== id);
    if (nextDefault) {
      const ver = (nextDefault as CashAccount & { version?: number }).version ?? 1;
      await host.persistAndEnqueue(
        "caja_cuenta",
        "update",
        nextDefault,
        { es_predeterminada: true },
        ver,
      );
    }
  }
}

export async function listCashCategoriesOp(host: SupabaseProviderHost): Promise<CashCategory[]> {
  await host.ensureInitialized();
  return listCategoriasFlujoInState(host);
}

export async function createCashCategoryOp(
  host: SupabaseProviderHost,
  input: CreateCategoryInput,
): Promise<CashCategory> {
  await host.ensureInitialized();
  const cat = await createCategoriaFlujoInState(host, input);
  const slugCode = cat.id;
  const uuidId = generateUuid();
  const idx = host.categoriasFlujo.findIndex((c) => c.id === cat.id);
  const withUuid = {
    ...cat,
    id: uuidId,
    codigo: slugCode,
  } as CashCategory & { codigo: string };

  if (idx !== -1) {
    host.categoriasFlujo[idx] = withUuid;
  }
  await host.persistAndEnqueue("categoria_flujo", "create", withUuid, withUuid, 1);
  return withUuid;
}

export async function updateCashCategoryOp(
  host: SupabaseProviderHost,
  id: string,
  patch: Partial<Pick<CashCategory, "nombre" | "activo">>,
): Promise<CashCategory> {
  await host.ensureInitialized();
  const prevVersion =
    (host.categoriasFlujo.find((c) => c.id === id) as (CashCategory & { version?: number }) | undefined)
      ?.version ?? 1;
  const cat = await updateCategoriaFlujoInState(host, id, patch);
  await host.persistAndEnqueue("categoria_flujo", "update", cat, patch, prevVersion);
  return cat;
}

export async function listSuppliersOp(host: SupabaseProviderHost): Promise<Supplier[]> {
  await host.ensureInitialized();
  return listProveedoresInState(host);
}

export async function createSupplierOp(
  host: SupabaseProviderHost,
  input: CreateSupplierInput,
): Promise<Supplier> {
  await host.ensureInitialized();
  const supplier = await createProveedorInState(host, input);
  await host.persistAndEnqueue("proveedor", "create", supplier, input, 1);
  return supplier;
}

export async function listPayablesOp(host: SupabaseProviderHost): Promise<AccountPayable[]> {
  await host.ensureInitialized();
  return listCuentasPorPagarInState(host);
}

export async function createPayableOp(
  host: SupabaseProviderHost,
  input: CreatePayableInput,
): Promise<AccountPayable> {
  await host.ensureInitialized();
  const prevFlowCount = host.flujoCaja.length;
  const prevPayCount = host.pagosProveedores.length;

  const payable = await createCuentaPorPagarInState(host, input);
  await host.persistAndEnqueue("cuenta_por_pagar", "create", payable, input, 1);

  if (host.flujoCaja.length > prevFlowCount) {
    const mov = host.flujoCaja[0];
    if (mov) {
      await host.persistAndEnqueue("flujo_caja", "create", mov, mov, 1);
    }
  }

  if (host.pagosProveedores.length > prevPayCount) {
    const pago = host.pagosProveedores[host.pagosProveedores.length - 1];
    if (pago) {
      const pagoWithSupplier = { ...pago, proveedor_id: payable.proveedor_id };
      await host.persistAndEnqueue("pago_proveedor", "create", pagoWithSupplier, pagoWithSupplier, 1);
    }
  }

  return payable;
}

export async function listSupplierPaymentsOp(
  host: SupabaseProviderHost,
  cuentaPorPagarId?: string,
): Promise<SupplierPayment[]> {
  await host.ensureInitialized();
  return listPagosProveedoresInState(host, cuentaPorPagarId);
}

export async function registerSupplierPaymentOp(
  host: SupabaseProviderHost,
  input: PaySupplierInput,
): Promise<SupplierPayment> {
  await host.ensureInitialized();
  const cxp = host.cuentasPorPagar.find((c) => c.id === input.cuenta_por_pagar_id);
  const cxpPrevVersion =
    (cxp as (AccountPayable & { version?: number }) | undefined)?.version ?? 1;

  const payment = await registrarAbonoProveedorInState(host, input);
  const mov = host.flujoCaja.find((m) => m.id === payment.movimiento_flujo_id);
  if (mov) {
    await host.persistAndEnqueue("flujo_caja", "create", mov, mov, 1);
  }

  const paymentWithSupplier = {
    ...payment,
    ...(cxp?.proveedor_id ? { proveedor_id: cxp.proveedor_id } : {}),
  };
  await host.persistAndEnqueue("pago_proveedor", "create", paymentWithSupplier, input, 1);

  const updatedPayable = host.cuentasPorPagar.find((c) => c.id === payment.cuenta_por_pagar_id);
  if (updatedPayable) {
    await host.persistAndEnqueue(
      "cuenta_por_pagar",
      "update",
      updatedPayable,
      updatedPayable,
      cxpPrevVersion,
    );
  }

  return payment;
}

export async function registerCustomerRefundOp(
  host: SupabaseProviderHost,
  input: RefundCustomerInput,
): Promise<CashFlowMovement> {
  await host.ensureInitialized();
  const mov = await registrarReembolsoClienteInState(host, input);
  await host.persistAndEnqueue("flujo_caja", "create", mov, input, 1);
  return mov;
}

export async function registerSupplierRefundOp(
  host: SupabaseProviderHost,
  input: RefundSupplierInput,
): Promise<CashFlowMovement> {
  await host.ensureInitialized();
  const mov = await registrarReembolsoProveedorInState(host, input);
  await host.persistAndEnqueue("flujo_caja", "create", mov, input, 1);
  return mov;
}

export async function registerExpenseRefundOp(
  host: SupabaseProviderHost,
  input: RefundExpenseInput,
): Promise<CashFlowMovement> {
  await host.ensureInitialized();
  const mov = await registrarReembolsoGastoInState(host, input);
  await host.persistAndEnqueue("flujo_caja", "create", mov, input, 1);
  return mov;
}

export async function listCashMovementsOp(
  host: SupabaseProviderHost,
  cajaId?: string,
): Promise<CashFlowMovement[]> {
  await host.ensureInitialized();
  return listFlujoCajaMovimientosInState(host, cajaId);
}

export async function createCashMovementOp(
  host: SupabaseProviderHost,
  input: CashMovementInput,
): Promise<CashFlowMovement> {
  await host.ensureInitialized();
  const mov = await createFlujoCajaMovimientoInState(host, input);
  await host.persistAndEnqueue("flujo_caja", "create", mov, input, 1);
  return mov;
}

export async function updateCashMovementOp(
  host: SupabaseProviderHost,
  id: string,
  patch: Partial<CashMovementInput>,
): Promise<CashFlowMovement> {
  await host.ensureInitialized();
  const prevVersion =
    (host.flujoCaja.find((m) => m.id === id) as (CashFlowMovement & { version?: number }) | undefined)
      ?.version ?? 1;
  const mov = await updateFlujoCajaMovimientoInState(host, id, patch);
  await host.persistAndEnqueue("flujo_caja", "update", mov, patch, prevVersion);
  return mov;
}

export async function deleteCashMovementOp(host: SupabaseProviderHost, id: string): Promise<void> {
  await host.ensureInitialized();
  const prevVersion =
    (host.flujoCaja.find((m) => m.id === id) as (CashFlowMovement & { version?: number }) | undefined)
      ?.version ?? 1;
  await deleteFlujoCajaMovimientoInState(host, id);
  await host.persistAndEnqueue("flujo_caja", "delete", { id, version: prevVersion }, { id }, prevVersion);
}

export async function updateCashMovementStatusOp(
  host: SupabaseProviderHost,
  id: string,
  estado: CashFlowMovement["estado"],
  aprobadoPor: string,
): Promise<CashFlowMovement> {
  await host.ensureInitialized();
  const prevVersion =
    (host.flujoCaja.find((m) => m.id === id) as (CashFlowMovement & { version?: number }) | undefined)
      ?.version ?? 1;
  const mov = await updateFlujoCajaEstadoInState(host, id, estado, aprobadoPor);
  await host.persistAndEnqueue(
    "flujo_caja",
    "update",
    mov,
    { estado, aprobado_por: aprobadoPor },
    prevVersion,
  );
  return mov;
}

export async function transferBetweenAccountsOp(
  host: SupabaseProviderHost,
  input: TransferCashInput,
): Promise<CashFlowMovement> {
  await host.ensureInitialized();
  const mov = await transferirEntreCajasInState(host, input);
  await host.persistAndEnqueue("flujo_caja", "create", mov, input, 1);
  return mov;
}
