import { describe, expect, it } from "vitest";
import { buildProfileSummaryStats } from "@/lib/domain/dashboard-summary";
import type { Customer, Order, Payment, Profile, ScheduledVisit } from "@/types";

describe("buildProfileSummaryStats", () => {
  const mockCustomer: Customer = {
    id: "cli-1",
    nombre: "Bodega La Fe",
    cedula_tipo: "J",
    cedula_numero: "123456789",
    telefono: "04121234567",
    direccion: "Av. Bolivar",
    zona_id: "zona-1",
    latitud: 10.123,
    longitud: -68.123,
    ubicacion_fuente: "manual",
    user_id: "prom-1",
    limite_credito: 500,
    score_crediticio: null,
    consentimiento: true,
    activo: true,
    foto_fachada: null,
    foto_cliente: null,
    foto_identidad: null,
    saldo_a_favor_usd: 0,
    version: 1,
    created_at: "2026-10-01T10:00:00Z",
    updated_at: "2026-10-01T10:00:00Z",
    deleted_at: null,
  };

  const todayIso = new Date().toISOString();

  const mockOrderToday: Order = {
    id: "ped-1",
    cliente_id: "cli-1",
    producto: "Galletas Trigo de Oro 90g",
    tipo_venta: "credito",
    precio_unitario_usd: 15,
    cantidad: 10,
    subtotal_usd: 150,
    descuento_usd: 0,
    iva_pct: 16,
    iva_usd: 24,
    recargo_mora_usd: 0,
    monto_total_usd: 150,
    estado: "entregado",
    motivo_rechazo: null,
    supervisor_id: "sup-1",
    promotor_id: "prom-1",
    cobrador_asignado_id: "cob-1",
    tasa_bcv: 45,
    monto_pagado_usd: 50,
    deuda_estado: "vencido",
    dias_credito: 15,
    fecha_pedido: todayIso,
    fecha_entrega: todayIso,
    fecha_vencimiento: todayIso,
    version: 1,
    created_at: todayIso,
    updated_at: todayIso,
    deleted_at: null,
  };

  const mockPaymentToday: Payment = {
    id: "cob-p1",
    pedido_id: "ped-1",
    cliente_id: "cli-1",
    monto: 50,
    moneda: "USD",
    tasa_aplicada: 45,
    monto_usd: 50,
    metodo_pago: "efectivo_usd",
    numero_transaccion: "REF123",
    banco_emisor: null,
    fecha_cobro: todayIso,
    registrado_por: "cob-1",
    cobrador_id: "cob-1",
    supervisor_id: "sup-1",
    verificado: true,
    verificado_por: "adm-1",
    verificado_at: todayIso,
    editado_por: null,
    editado_en: null,
    created_at: todayIso,
    updated_at: todayIso,
    deleted_at: null,
  };

  const baseData = {
    clientes: [mockCustomer],
    pedidos: [mockOrderToday],
    cobros: [mockPaymentToday],
    visitas: [] as ScheduledVisit[],
  };

  it("builds non-monetary stats for promotor without exposing amountUsd", () => {
    const promotor: Profile = {
      id: "prom-1",
      name: "Pedro Promotor",
      role: "promotor",
      phone: "+584121234567",
      email: "p@erp.com",
      created_at: todayIso,
      updated_at: todayIso,
    };

    const stats = buildProfileSummaryStats(promotor, baseData);
    expect(stats.map((s) => s.label)).toEqual([
      "Mis clientes",
      "Pedidos captados",
      "Con deuda",
      "Asistencia hoy",
    ]);

    for (const item of stats) {
      expect(item.amountUsd).toBeUndefined();
    }
  });

  it("attaches amountUsd to monetary cards for owner/admin", () => {
    const owner: Profile = {
      id: "own-1",
      name: "Dueño",
      role: "owner",
      phone: "+584121234567",
      email: "owner@erp.com",
      created_at: todayIso,
      updated_at: todayIso,
    };

    const stats = buildProfileSummaryStats(owner, baseData);
    const ventas = stats.find((s) => s.label === "Ventas de hoy");
    const cobrado = stats.find((s) => s.label === "Cobrado hoy");
    const clientes = stats.find((s) => s.label === "Clientes activos");

    expect(ventas?.amountUsd).toBe(150);
    expect(ventas?.value).toBe("$150.00");

    expect(cobrado?.amountUsd).toBe(50);
    expect(cobrado?.value).toBe("$50.00");

    expect(clientes?.amountUsd).toBeUndefined();
  });

  it("attaches amountUsd to monetary cards for supervisor", () => {
    const supervisor: Profile = {
      id: "sup-1",
      name: "Super",
      role: "supervisor",
      phone: "+584121234567",
      email: "sup@erp.com",
      created_at: todayIso,
      updated_at: todayIso,
    };

    const stats = buildProfileSummaryStats(supervisor, baseData);
    const vencida = stats.find((s) => s.label === "Cartera vencida");
    const cobrado = stats.find((s) => s.label === "Cobrado hoy");

    expect(vencida?.amountUsd).toBe(100); // 150 total - 50 pagado
    expect(cobrado?.amountUsd).toBe(50);
  });

  it("attaches amountUsd to monetary cards for cobrador", () => {
    const cobrador: Profile = {
      id: "cob-1",
      name: "Carlos",
      role: "cobrador",
      phone: "+584121234567",
      email: "cob@erp.com",
      created_at: todayIso,
      updated_at: todayIso,
    };

    const stats = buildProfileSummaryStats(cobrador, baseData);
    const porCobrar = stats.find((s) => s.label === "Por cobrar");

    expect(porCobrar?.amountUsd).toBe(100);
  });

  it("honors custom formatCurrency function when provided", () => {
    const owner: Profile = {
      id: "own-1",
      name: "Dueño",
      role: "owner",
      phone: "+584121234567",
      email: "owner@erp.com",
      created_at: todayIso,
      updated_at: todayIso,
    };

    const customFormatter = (usd: number) => `CUSTOM: ${usd}`;
    const stats = buildProfileSummaryStats(owner, baseData, customFormatter);
    const ventas = stats.find((s) => s.label === "Ventas de hoy");

    expect(ventas?.value).toBe("CUSTOM: 150");
    expect(ventas?.amountUsd).toBe(150);
  });
});
