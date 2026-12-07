import type {
  AccountPayable,
  CashAccount,
  CashCategory,
  CashFlowMovement,
  Supplier,
  SupplierPayment,
} from "@/types";
import { roundCurrency } from "@/types";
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
import { type MockStateContext, newId, nowIso } from "./state";

export async function listCajasCuentasInState(ctx: MockStateContext): Promise<CashAccount[]> {
  return ctx.cajas.filter((c) => c.activo && !c.deleted_at).map((c) => ({ ...c }));
}

export async function createCajaCuentaInState(
  ctx: MockStateContext,
  input: CreateCashAccountInput,
): Promise<CashAccount> {
  const ts = nowIso();
  const rate = input.tasa_cambio && input.tasa_cambio > 0 ? input.tasa_cambio : 1;
  const initialAmount = input.saldo_inicial && input.saldo_inicial > 0 ? input.saldo_inicial : 0;
  const initialUsd = input.moneda === "USD" ? initialAmount : roundCurrency(initialAmount / rate);
  const initialVes = input.moneda === "VES" ? initialAmount : roundCurrency(initialAmount * rate);

  if (input.es_predeterminada) {
    for (const c of ctx.cajas) {
      c.es_predeterminada = false;
    }
  }

  const nueva: CashAccount = {
    id: newId(),
    nombre: input.nombre.trim(),
    tipo: input.tipo,
    moneda: input.moneda,
    saldo_actual_usd: initialUsd,
    saldo_actual_ves: initialVes,
    activo: true,
    es_predeterminada: Boolean(input.es_predeterminada),
    created_at: ts,
    updated_at: ts,
  };
  ctx.cajas.push(nueva);

  if (initialAmount > 0) {
    const aperturaMov: CashFlowMovement = {
      id: newId(),
      caja_cuenta_id: nueva.id,
      tipo: "ingreso",
      categoria: "saldo_inicial",
      monto: initialAmount,
      moneda: input.moneda,
      monto_usd: initialUsd,
      tasa_aplicada: rate,
      referencia: "APERTURA-CUENTA",
      estado: "aprobado",
      registrado_por: input.registrado_por,
      aprobado_por: input.registrado_por,
      fecha: ts,
      notas: `Saldo inicial apertura de cuenta ${nueva.nombre}`,
      created_at: ts,
      updated_at: ts,
    };
    ctx.flujoCaja.unshift(aperturaMov);
  }

  return { ...nueva };
}

export async function updateCajaCuentaInState(
  ctx: MockStateContext,
  id: string,
  patch: UpdateCashAccountInput,
): Promise<CashAccount> {
  const idx = ctx.cajas.findIndex((c) => c.id === id);
  if (idx === -1) throw new Error("Cuenta no encontrada");
  const target = ctx.cajas[idx];
  const ts = nowIso();
  const fallbackRate = ctx.tasaActual("USD");
  const rate = patch.tasa_cambio && patch.tasa_cambio > 0 ? patch.tasa_cambio : fallbackRate;

  let newUsd = target.saldo_actual_usd;
  let newVes = target.saldo_actual_ves;

  if (patch.saldo_ajustado !== undefined) {
    const oldAmount = target.moneda === "USD" ? target.saldo_actual_usd : target.saldo_actual_ves;
    const newAmount = patch.saldo_ajustado;
    const diff = roundCurrency(newAmount - oldAmount);

    if (diff !== 0) {
      newUsd = target.moneda === "USD" ? newAmount : roundCurrency(newAmount / rate);
      newVes = target.moneda === "VES" ? newAmount : roundCurrency(newAmount * rate);

      const diffUsd =
        target.moneda === "USD" ? Math.abs(diff) : roundCurrency(Math.abs(diff) / rate);

      const ajusteMov: CashFlowMovement = {
        id: newId(),
        caja_cuenta_id: target.id,
        caja_destino_id: null,
        tipo: diff > 0 ? "ingreso" : "egreso",
        categoria: "ajuste_saldo",
        monto: Math.abs(diff),
        moneda: target.moneda,
        monto_usd: diffUsd,
        tasa_aplicada: rate,
        referencia: "REAJUSTE-SALDO",
        comprobante_url: null,
        estado: "aprobado",
        registrado_por: patch.registrado_por ?? "sistema",
        aprobado_por: patch.registrado_por ?? "sistema",
        fecha: ts,
        notas: patch.motivo_reajuste
          ? `Reajuste de saldo: ${patch.motivo_reajuste}`
          : `Reajuste manual de saldo en ${target.nombre}`,
        created_at: ts,
        updated_at: ts,
      };
      ctx.flujoCaja.unshift(ajusteMov);
    }
  }

  if (patch.es_predeterminada !== undefined) {
    if (patch.es_predeterminada) {
      for (const c of ctx.cajas) {
        if (c.id !== id) c.es_predeterminada = false;
      }
    }
  }

  const updated: CashAccount = {
    ...target,
    ...(patch.nombre !== undefined ? { nombre: patch.nombre.trim() } : {}),
    ...(patch.activo !== undefined ? { activo: patch.activo } : {}),
    ...(patch.es_predeterminada !== undefined ? { es_predeterminada: patch.es_predeterminada } : {}),
    saldo_actual_usd: newUsd,
    saldo_actual_ves: newVes,
    updated_at: ts,
  };
  ctx.cajas[idx] = updated;
  return { ...updated };
}

export async function deleteCajaCuentaInState(
  ctx: MockStateContext,
  id: string,
): Promise<void> {
  const idx = ctx.cajas.findIndex((c) => c.id === id);
  if (idx === -1) throw new Error("Cuenta no encontrada");
  const target = ctx.cajas[idx];
  const ts = nowIso();

  const updated: CashAccount = {
    ...target,
    activo: false,
    es_predeterminada: false,
    deleted_at: ts,
    updated_at: ts,
  };
  ctx.cajas[idx] = updated;

  // Si la cuenta eliminada era la predeterminada, asignar la siguiente activa si existe
  if (target.es_predeterminada) {
    const nextAcc = ctx.cajas.find((c) => c.id !== id && c.activo && !c.deleted_at);
    if (nextAcc) {
      nextAcc.es_predeterminada = true;
    }
  }
}

export async function listCategoriasFlujoInState(ctx: MockStateContext): Promise<CashCategory[]> {
  return ctx.categoriasFlujo.map((c) => ({ ...c }));
}

export async function createCategoriaFlujoInState(
  ctx: MockStateContext,
  input: CreateCategoryInput,
): Promise<CashCategory> {
  const ts = nowIso();
  const idSlug = input.nombre.toLowerCase().trim().replace(/[^a-z0-9]+/g, "_");
  const id = ctx.categoriasFlujo.some((c) => c.id === idSlug)
    ? `${idSlug}_${newId().slice(0, 4)}`
    : idSlug;

  const nueva: CashCategory = {
    id,
    nombre: input.nombre.trim(),
    tipo: input.tipo,
    es_sistema: false,
    activo: true,
    icono: input.icono ?? "tag",
    created_at: ts,
  };
  ctx.categoriasFlujo.push(nueva);
  return { ...nueva };
}

export async function updateCategoriaFlujoInState(
  ctx: MockStateContext,
  id: string,
  patch: Partial<Pick<CashCategory, "nombre" | "activo">>,
): Promise<CashCategory> {
  const idx = ctx.categoriasFlujo.findIndex((c) => c.id === id);
  if (idx === -1) throw new Error("Categoría no encontrada");
  const updated: CashCategory = {
    ...ctx.categoriasFlujo[idx],
    ...patch,
  };
  ctx.categoriasFlujo[idx] = updated;
  return { ...updated };
}

export async function listProveedoresInState(ctx: MockStateContext): Promise<Supplier[]> {
  return ctx.proveedores.map((p) => ({ ...p }));
}

export async function createProveedorInState(
  ctx: MockStateContext,
  input: CreateSupplierInput,
): Promise<Supplier> {
  const ts = nowIso();
  const nuevo: Supplier = {
    id: newId(),
    nombre: input.nombre.trim(),
    rif: input.rif ? input.rif.trim().toUpperCase() : null,
    telefono: input.telefono ? input.telefono.trim() : null,
    contacto: input.contacto ? input.contacto.trim() : null,
    activo: true,
    created_at: ts,
    updated_at: ts,
  };
  ctx.proveedores.push(nuevo);
  return { ...nuevo };
}

export async function listCuentasPorPagarInState(ctx: MockStateContext): Promise<AccountPayable[]> {
  return ctx.cuentasPorPagar.map((cxp) => {
    const payments = ctx.pagosProveedores.filter((p) => p.cuenta_por_pagar_id === cxp.id);
    const totalPaidUsd = roundCurrency(payments.reduce((acc, p) => acc + p.monto_usd, 0));
    const pendingUsd = roundCurrency(Math.max(0, cxp.monto_total_usd - totalPaidUsd));
    let estado = cxp.estado;
    if (pendingUsd <= 0.01) {
      estado = "pagado";
    } else if (totalPaidUsd > 0) {
      estado = "pagando";
    } else {
      const today = nowIso().slice(0, 10);
      if (cxp.fecha_vencimiento && cxp.fecha_vencimiento < today) {
        estado = "vencido";
      }
    }
    return {
      ...cxp,
      monto_pagado_usd: totalPaidUsd,
      saldo_pendiente_usd: pendingUsd,
      estado,
    };
  });
}

export async function createCuentaPorPagarInState(
  ctx: MockStateContext,
  input: CreatePayableInput,
): Promise<AccountPayable> {
  const ts = nowIso();
  const rate = input.tasa_aplicada > 0 ? input.tasa_aplicada : 1;
  const montoTotalUsd =
    input.moneda === "USD" ? input.monto_total : roundCurrency(input.monto_total / rate);
  const isContado = input.condicion_pago === "contado";
  const initialPaidUsd = isContado
    ? montoTotalUsd
    : Math.max(0, Math.min(montoTotalUsd, roundCurrency(input.inicial_usd ?? 0)));
  const hasInitialPayment = (isContado || initialPaidUsd > 0.01) && Boolean(input.caja_cuenta_id);
  const effectivePaidUsd = isContado ? montoTotalUsd : hasInitialPayment ? initialPaidUsd : 0;
  const saldoPendienteUsd = roundCurrency(Math.max(0, montoTotalUsd - effectivePaidUsd));
  const estado =
    saldoPendienteUsd <= 0.01
      ? "pagado"
      : effectivePaidUsd > 0.01
        ? "pagando"
        : "pendiente";
  const montoPagadoUsd = effectivePaidUsd;

  const direction = input.tipo ?? "egreso";
  const numeroCuotas = Math.max(1, input.numero_cuotas ?? 1);
  const frecuenciaCuotas = input.frecuencia_cuotas ?? "unica";
  const resolvedProveedorId = input.proveedor_id ?? input.contraparte_id ?? "tercero";

  const nueva: AccountPayable = {
    id: newId(),
    proveedor_id: resolvedProveedorId,
    tipo: direction,
    contraparte_tipo: input.contraparte_tipo ?? (input.proveedor_id ? "proveedor" : "tercero"),
    contraparte_id: input.contraparte_id ?? input.proveedor_id ?? null,
    contraparte_nombre: input.contraparte_nombre?.trim() ?? null,
    categoria: input.categoria ?? null,
    numero_cuotas: numeroCuotas,
    frecuencia_cuotas: frecuenciaCuotas,
    numero_factura: input.numero_factura?.trim() ?? null,
    concepto: input.concepto.trim(),
    monto_total: input.monto_total,
    moneda: input.moneda,
    monto_total_usd: montoTotalUsd,
    monto_pagado_usd: montoPagadoUsd,
    saldo_pendiente_usd: saldoPendienteUsd,
    tasa_aplicada: input.tasa_aplicada,
    fecha_emision: input.fecha_emision ?? ts,
    fecha_vencimiento: input.fecha_vencimiento,
    estado,
    registrado_por: input.registrado_por,
    notas: input.notas?.trim() ?? null,
    created_at: ts,
    updated_at: ts,
  };
  ctx.cuentasPorPagar.push(nueva);

  if (hasInitialPayment && input.caja_cuenta_id) {
    const movId = newId();
    const initialAmountOriginal =
      isContado
        ? input.monto_total
        : input.moneda === "USD"
          ? effectivePaidUsd
          : roundCurrency(effectivePaidUsd * rate);

    const mov: CashFlowMovement = {
      id: movId,
      caja_cuenta_id: input.caja_cuenta_id,
      tipo: direction,
      categoria: input.categoria ?? (direction === "ingreso" ? "cobro_pedido" : "pago_proveedor"),
      monto: initialAmountOriginal,
      moneda: input.moneda,
      monto_usd: effectivePaidUsd,
      tasa_aplicada: rate,
      referencia: input.numero_factura
        ? input.numero_factura
        : isContado
          ? "PAGO-CONTADO"
          : "INICIAL-CREDITO",
      estado: "aprobado",
      registrado_por: input.registrado_por,
      aprobado_por: input.registrado_por,
      proveedor_id: resolvedProveedorId,
      cuenta_por_pagar_id: nueva.id,
      fecha: ts,
      notas:
        input.notas ??
        (isContado
          ? `Pago al contado: ${input.concepto}`
          : `Inicial de compromiso a crédito: ${input.concepto}`),
      created_at: ts,
      updated_at: ts,
    };
    ctx.flujoCaja.unshift(mov);

    const pago: SupplierPayment = {
      id: newId(),
      cuenta_por_pagar_id: nueva.id,
      caja_cuenta_id: input.caja_cuenta_id,
      movimiento_flujo_id: movId,
      monto: initialAmountOriginal,
      moneda: input.moneda,
      monto_usd: effectivePaidUsd,
      tasa_aplicada: rate,
      fecha: ts,
      referencia: input.numero_factura ?? (isContado ? "PAGO-CONTADO" : "INICIAL-CREDITO"),
      registrado_por: input.registrado_por,
      notas: isContado
        ? "Pago al contado al registrar compromiso"
        : "Abono inicial al registrar compromiso a crédito",
      created_at: ts,
    };
    ctx.pagosProveedores.push(pago);
  }

  return { ...nueva };
}

export async function listPagosProveedoresInState(
  ctx: MockStateContext,
  cuentaPorPagarId?: string,
): Promise<SupplierPayment[]> {
  let list = ctx.pagosProveedores;
  if (cuentaPorPagarId) {
    list = list.filter((p) => p.cuenta_por_pagar_id === cuentaPorPagarId);
  }
  return list.map((p) => ({ ...p }));
}

export async function registrarAbonoProveedorInState(
  ctx: MockStateContext,
  input: PaySupplierInput,
): Promise<SupplierPayment> {
  const cxpIdx = ctx.cuentasPorPagar.findIndex((c) => c.id === input.cuenta_por_pagar_id);
  if (cxpIdx === -1) throw new Error("Cuenta por pagar no encontrada");
  const cxp = ctx.cuentasPorPagar[cxpIdx];
  const ts = nowIso();
  const rate = input.tasa_aplicada > 0 ? input.tasa_aplicada : 1;
  const montoUsd = input.moneda === "USD" ? input.monto : roundCurrency(input.monto / rate);

  const direction = cxp.tipo === "ingreso" ? "ingreso" : "egreso";
  const mov: CashFlowMovement = {
    id: newId(),
    caja_cuenta_id: input.caja_cuenta_id,
    tipo: direction,
    categoria: cxp.categoria ?? (direction === "ingreso" ? "cobro_pedido" : "pago_proveedor"),
    monto: input.monto,
    moneda: input.moneda,
    monto_usd: montoUsd,
    tasa_aplicada: input.tasa_aplicada,
    referencia: input.referencia ?? cxp.numero_factura ?? "ABONO-PROV",
    estado: "aprobado",
    registrado_por: input.registrado_por,
    aprobado_por: input.registrado_por,
    proveedor_id: cxp.proveedor_id,
    cuenta_por_pagar_id: cxp.id,
    fecha: ts,
    notas: input.notas ?? `${direction === "ingreso" ? "Cobro" : "Pago"} de cuota ${cxp.numero_factura ?? cxp.concepto}`,
    created_at: ts,
    updated_at: ts,
  };
  ctx.flujoCaja.unshift(mov);

  const pago: SupplierPayment = {
    id: newId(),
    cuenta_por_pagar_id: cxp.id,
    caja_cuenta_id: input.caja_cuenta_id,
    movimiento_flujo_id: mov.id,
    monto: input.monto,
    moneda: input.moneda,
    monto_usd: montoUsd,
    tasa_aplicada: input.tasa_aplicada,
    referencia: input.referencia ?? null,
    fecha: ts,
    registrado_por: input.registrado_por,
    notas: input.notas ?? null,
    created_at: ts,
  };
  ctx.pagosProveedores.push(pago);

  const relatedPayments = ctx.pagosProveedores.filter((p) => p.cuenta_por_pagar_id === cxp.id);
  const totalPaidUsd = roundCurrency(relatedPayments.reduce((acc, p) => acc + p.monto_usd, 0));
  const pendingUsd = roundCurrency(Math.max(0, cxp.monto_total_usd - totalPaidUsd));
  ctx.cuentasPorPagar[cxpIdx] = {
    ...cxp,
    monto_pagado_usd: totalPaidUsd,
    saldo_pendiente_usd: pendingUsd,
    estado: pendingUsd <= 0.01 ? "pagado" : "pagando",
    updated_at: ts,
  };

  return { ...pago };
}

export async function registrarReembolsoClienteInState(
  ctx: MockStateContext,
  input: RefundCustomerInput,
): Promise<CashFlowMovement> {
  const ts = nowIso();
  const rate = input.tasa_aplicada > 0 ? input.tasa_aplicada : 1;
  const montoUsd = input.moneda === "USD" ? input.monto : roundCurrency(input.monto / rate);

  const mov: CashFlowMovement = {
    id: newId(),
    caja_cuenta_id: input.caja_cuenta_id,
    tipo: "egreso",
    categoria: "reembolso_cliente",
    monto: input.monto,
    moneda: input.moneda,
    monto_usd: montoUsd,
    tasa_aplicada: input.tasa_aplicada,
    referencia: input.referencia ?? "REEMBOLSO-CLIENTE",
    estado: "aprobado",
    registrado_por: input.registrado_por,
    aprobado_por: input.registrado_por,
    pedido_id: input.pedido_id ?? null,
    fecha: ts,
    notas: input.motivo,
    created_at: ts,
    updated_at: ts,
  };
  ctx.flujoCaja.unshift(mov);
  return { ...mov };
}

export async function registrarReembolsoProveedorInState(
  ctx: MockStateContext,
  input: RefundSupplierInput,
): Promise<CashFlowMovement> {
  const ts = nowIso();
  const rate = input.tasa_aplicada > 0 ? input.tasa_aplicada : 1;
  const montoUsd = input.moneda === "USD" ? input.monto : roundCurrency(input.monto / rate);

  const mov: CashFlowMovement = {
    id: newId(),
    caja_cuenta_id: input.caja_cuenta_id,
    tipo: "ingreso",
    categoria: "reembolso_proveedor",
    monto: input.monto,
    moneda: input.moneda,
    monto_usd: montoUsd,
    tasa_aplicada: input.tasa_aplicada,
    referencia: input.referencia ?? "REEMBOLSO-PROVEEDOR",
    estado: "aprobado",
    registrado_por: input.registrado_por,
    aprobado_por: input.registrado_por,
    proveedor_id: input.proveedor_id ?? null,
    cuenta_por_pagar_id: input.cuenta_por_pagar_id ?? null,
    fecha: ts,
    notas: input.motivo,
    created_at: ts,
    updated_at: ts,
  };
  ctx.flujoCaja.unshift(mov);
  return { ...mov };
}

export async function registrarReembolsoGastoInState(
  ctx: MockStateContext,
  input: RefundExpenseInput,
): Promise<CashFlowMovement> {
  const ts = nowIso();
  const rate = input.tasa_aplicada > 0 ? input.tasa_aplicada : 1;
  const montoUsd = input.moneda === "USD" ? input.monto : roundCurrency(input.monto / rate);

  const mov: CashFlowMovement = {
    id: newId(),
    caja_cuenta_id: input.caja_cuenta_id,
    tipo: "ingreso",
    categoria: "reembolso_gasto",
    monto: input.monto,
    moneda: input.moneda,
    monto_usd: montoUsd,
    tasa_aplicada: input.tasa_aplicada,
    referencia: input.referencia ?? "REINTEGRO-GASTO",
    estado: "aprobado",
    registrado_por: input.registrado_por,
    aprobado_por: input.registrado_por,
    gasto_reembolsado_id: input.gasto_original_id ?? null,
    fecha: ts,
    notas: input.motivo,
    created_at: ts,
    updated_at: ts,
  };
  ctx.flujoCaja.unshift(mov);
  return { ...mov };
}

export async function listFlujoCajaMovimientosInState(
  ctx: MockStateContext,
  cajaId?: string,
): Promise<CashFlowMovement[]> {
  let list = ctx.flujoCaja;
  if (cajaId) {
    list = list.filter((m) => m.caja_cuenta_id === cajaId || m.caja_destino_id === cajaId);
  }
  return list.map((m) => ({ ...m })).sort((a, b) => (a.fecha < b.fecha ? 1 : -1));
}

export async function createFlujoCajaMovimientoInState(
  ctx: MockStateContext,
  input: CashMovementInput,
): Promise<CashFlowMovement> {
  const ts = nowIso();
  const nuevo: CashFlowMovement = {
    id: newId(),
    caja_cuenta_id: input.caja_cuenta_id,
    caja_destino_id: input.caja_destino_id ?? null,
    tipo: input.tipo,
    categoria: input.categoria,
    monto: input.monto,
    moneda: input.moneda,
    monto_usd: input.monto_usd,
    tasa_aplicada: input.tasa_aplicada,
    referencia: input.referencia ?? null,
    comprobante_url: input.comprobante_url ?? null,
    estado: input.estado ?? "pendiente_aprobacion",
    registrado_por: input.registrado_por,
    aprobado_por: input.estado === "aprobado" ? input.registrado_por : null,
    fecha: input.fecha ?? ts,
    notas: input.notas ?? null,
    pedido_id: input.pedido_id ?? null,
    created_at: ts,
    updated_at: ts,
  };
  ctx.flujoCaja.unshift(nuevo);
  return { ...nuevo };
}

export async function updateFlujoCajaEstadoInState(
  ctx: MockStateContext,
  id: string,
  estado: CashFlowMovement["estado"],
  aprobadoPor: string,
): Promise<CashFlowMovement> {
  const idx = ctx.flujoCaja.findIndex((m) => m.id === id);
  if (idx === -1) throw new Error("Movimiento no encontrado");
  const updated: CashFlowMovement = {
    ...ctx.flujoCaja[idx],
    estado,
    aprobado_por: aprobadoPor,
    updated_at: nowIso(),
  };
  ctx.flujoCaja[idx] = updated;
  return { ...updated };
}

export async function updateFlujoCajaMovimientoInState(
  ctx: MockStateContext,
  id: string,
  patch: Partial<CashMovementInput>,
): Promise<CashFlowMovement> {
  const idx = ctx.flujoCaja.findIndex((m) => m.id === id);
  if (idx === -1) throw new Error("Movimiento no encontrado");
  const current = ctx.flujoCaja[idx];
  const nextMonto = patch.monto ?? current.monto;
  const nextMoneda = patch.moneda ?? current.moneda;
  const nextRate = patch.tasa_aplicada && patch.tasa_aplicada > 0 ? patch.tasa_aplicada : current.tasa_aplicada;
  const nextMontoUsd =
    nextMoneda === "USD" ? nextMonto : roundCurrency(nextMonto / (nextRate > 0 ? nextRate : 1));

  const updated: CashFlowMovement = {
    ...current,
    ...patch,
    monto: nextMonto,
    moneda: nextMoneda,
    tasa_aplicada: nextRate,
    monto_usd: nextMontoUsd,
    updated_at: nowIso(),
  };
  ctx.flujoCaja[idx] = updated;
  return { ...updated };
}

export async function deleteFlujoCajaMovimientoInState(
  ctx: MockStateContext,
  id: string,
): Promise<void> {
  const idx = ctx.flujoCaja.findIndex((m) => m.id === id);
  if (idx === -1) throw new Error("Movimiento no encontrado");
  ctx.flujoCaja.splice(idx, 1);
}

export async function transferirEntreCajasInState(
  ctx: MockStateContext,
  input: TransferCashInput,
): Promise<CashFlowMovement> {
  const ts = nowIso();
  const rate = input.tasa_aplicada > 0 ? input.tasa_aplicada : 1;
  const montoUsd = input.moneda === "USD" ? input.monto : roundCurrency(input.monto / rate);

  const mov: CashFlowMovement = {
    id: newId(),
    caja_cuenta_id: input.caja_origen_id,
    caja_destino_id: input.caja_destino_id,
    tipo: "transferencia",
    categoria: "ajuste",
    monto: input.monto,
    moneda: input.moneda,
    monto_usd: montoUsd,
    tasa_aplicada: input.tasa_aplicada,
    referencia: input.referencia ?? null,
    comprobante_url: null,
    estado: "aprobado",
    registrado_por: input.registrado_por,
    aprobado_por: input.registrado_por,
    fecha: ts,
    notas: input.notas ?? null,
    created_at: ts,
    updated_at: ts,
  };
  ctx.flujoCaja.unshift(mov);
  return { ...mov };
}
