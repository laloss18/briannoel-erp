import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useOrderActions } from "@/lib/hooks/use-order-actions";
import type { Order, Profile } from "@/types";

const mockUser: Profile = {
  id: "u1",
  role: "admin",
  name: "Admin User",
  phone: "123",
  email: "admin@test.com",
  created_at: "",
  updated_at: "",
};

const mockOrder: Order = {
  id: "ord-1",
  cliente_id: "c1",
  promotor_id: "u1",
  supervisor_id: null,
  cobrador_asignado_id: null,
  producto: "Galletas Trigo de Oro 90g",
  cantidad: 10,
  precio_unitario_usd: 10,
  estado: "captado",
  tipo_venta: "credito",
  dias_credito: 15,
  descuento_usd: 0,
  subtotal_usd: 100,
  iva_pct: 0,
  iva_usd: 0,
  recargo_mora_usd: 0,
  monto_total_usd: 100,
  monto_pagado_usd: 0,
  tasa_bcv: 40,
  deuda_estado: "pendiente",
  motivo_rechazo: null,
  fecha_pedido: "2026-11-01",
  fecha_entrega: null,
  fecha_vencimiento: "2026-11-16",
  deleted_at: null,
  version: 1,
  created_at: "",
  updated_at: "",
};

describe("useOrderActions", () => {
  it("initializes with closed modals and empty states", () => {
    const { result } = renderHook(() => useOrderActions({ user: mockUser }));

    expect(result.current.orderForPayment).toBeNull();
    expect(result.current.orderToDelete).toBeNull();
    expect(result.current.orderForReject).toBeNull();
    expect(result.current.orderForCancel).toBeNull();
    expect(result.current.orderForDiscount).toBeNull();
    expect(result.current.orderForManualClose).toBeNull();
    expect(result.current.orderForCollectorAssign).toBeNull();
    expect(result.current.processing).toBe(false);
  });

  it("opens reject modal and sets initial reason", () => {
    const { result } = renderHook(() => useOrderActions({ user: mockUser }));

    act(() => {
      result.current.openRejectModal(mockOrder);
    });

    expect(result.current.orderForReject).toEqual(mockOrder);
    expect(result.current.rejectReason).toBe("");

    act(() => {
      result.current.setRejectReason("No disponible");
    });

    expect(result.current.rejectReason).toBe("No disponible");
  });

  it("opens discount modal with order discount value", () => {
    const { result } = renderHook(() => useOrderActions({ user: mockUser }));
    const discountedOrder = { ...mockOrder, descuento_usd: 5.5 };

    act(() => {
      result.current.openDiscountModal(discountedOrder);
    });

    expect(result.current.orderForDiscount).toEqual(discountedOrder);
    expect(result.current.discountValue).toBe("5.5");
  });
});
