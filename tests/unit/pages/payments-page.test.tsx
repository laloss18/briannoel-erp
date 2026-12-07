import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import CobrosPage from "@/app/(app)/cobros/page";
import type { Payment, Order, Customer, Profile } from "@/types";

let mockUser = { id: "u-owner", name: "María Pérez", role: "owner" };

vi.mock("@/lib/session/session-provider", () => ({
  useSession: () => ({
    user: mockUser,
    ready: true,
  }),
}));

const mockCustomers: Customer[] = [
  {
    id: "cli-1",
    user_id: "u-1",
    nombre: "Comercial San José",
    telefono: "+584121234567",
    cedula_tipo: "J",
    cedula_numero: "123456780",
    direccion: "Av. Principal 1",
    latitud: 10.48,
    longitud: -66.9,
    ubicacion_fuente: "gps",
    zona_id: "z-1",
    limite_credito: 500,
    score_crediticio: 85,
    consentimiento: true,
    activo: true,
    foto_fachada: null,
    foto_cliente: null,
    foto_identidad: null,
    version: 1,
    deleted_at: null,
    created_at: "2026-10-01T10:00:00Z",
    updated_at: "2026-10-01T10:00:00Z",
  },
];

const mockOrders: Order[] = [
  {
    id: "ped-1",
    cliente_id: "cli-1",
    producto: "Galletas Trigo de Oro 90g",
    cantidad: 10,
    tipo_venta: "credito",
    precio_unitario_usd: 15,
    subtotal_usd: 150,
    descuento_usd: 0,
    iva_pct: 16,
    iva_usd: 24,
    recargo_mora_usd: 0,
    monto_total_usd: 150,
    estado: "entregado",
    motivo_rechazo: null,
    supervisor_id: null,
    promotor_id: "u-1",
    cobrador_asignado_id: null,
    tasa_bcv: 40,
    monto_pagado_usd: 50,
    deuda_estado: "pagando",
    dias_credito: 15,
    fecha_pedido: "2026-10-10T10:00:00Z",
    fecha_entrega: "2026-10-10T14:00:00Z",
    fecha_vencimiento: "2026-10-25T14:00:00Z",
    version: 1,
    deleted_at: null,
    created_at: "2026-10-10T10:00:00Z",
    updated_at: "2026-10-10T10:00:00Z",
  },
];

const mockPayments: Payment[] = [
  {
    id: "cobro-1",
    pedido_id: "ped-1",
    cliente_id: "cli-1",
    registrado_por: "u-1",
    supervisor_id: null,
    cobrador_id: null,
    monto: 50,
    moneda: "USD",
    tasa_aplicada: 40,
    monto_usd: 50,
    metodo_pago: "efectivo_usd",
    numero_recibo: "REC-001",
    numero_transaccion: null,
    banco_emisor: null,
    fecha_cobro: "2026-10-26T10:00:00Z",
    verificado: false,
    verificado_por: null,
    verificado_at: null,
    editado_por: null,
    editado_en: null,
    deleted_at: null,
    created_at: "2026-10-26T10:00:00Z",
    updated_at: "2026-10-26T10:00:00Z",
  },
  {
    id: "cobro-2",
    pedido_id: "ped-1",
    cliente_id: "cli-1",
    registrado_por: "u-1",
    supervisor_id: null,
    cobrador_id: null,
    monto: 50,
    moneda: "USD",
    tasa_aplicada: 40,
    monto_usd: 50,
    metodo_pago: "pago_movil",
    numero_recibo: "REC-002",
    numero_transaccion: "TR-999",
    banco_emisor: "Banesco",
    fecha_cobro: "2026-10-26T11:00:00Z",
    verificado: false,
    verificado_por: null,
    verificado_at: null,
    editado_por: null,
    editado_en: null,
    deleted_at: null,
    created_at: "2026-10-26T11:00:00Z",
    updated_at: "2026-10-26T11:00:00Z",
  },
];

const mockProfiles: Profile[] = [
  {
    id: "u-owner",
    role: "owner",
    name: "María Pérez",
    phone: "+584121111111",
    email: "owner@briannoel.test",
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  },
];

const mockVerificarCobrosLote = vi.fn().mockResolvedValue(2);

vi.mock("@/lib/data", () => ({
  getDataProvider: () => ({
    listClientes: async () => mockCustomers,
    listPedidos: async () => mockOrders,
    listCobros: async () => mockPayments,
    listProfiles: async () => mockProfiles,
    listZonas: async () => [],
    verificarCobro: vi.fn(),
    verificarCobrosLote: mockVerificarCobrosLote,
    deleteCobro: vi.fn(),
  }),
}));

describe("PaymentsPage - Cash Close and Batch Reconciliation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUser = { id: "u-owner", name: "María Pérez", role: "owner" };
  });

  it("renders cash reconciliation summary for owner", async () => {
    render(<CobrosPage />);

    expect(await screen.findByText("Arqueo de jornada")).toBeInTheDocument();
    expect(screen.getAllByText("Comercial San José").length).toBeGreaterThanOrEqual(1);
  });

  it("activates selection mode via long-press, selects pending payments, and confirms batch verification", async () => {
    render(<CobrosPage />);

    expect(await screen.findByText("Arqueo de jornada")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^seleccionar$/i })).not.toBeInTheDocument();

    const receiptEl = screen.getAllByText(/REC-/i)[0];
    fireEvent.pointerDown(receiptEl, { clientX: 100, clientY: 100, button: 0, pointerType: "touch" });
    await new Promise((r) => setTimeout(r, 500));
    fireEvent.pointerUp(receiptEl);

    expect(await screen.findByRole("button", { name: /listo/i })).toBeInTheDocument();
    expect(document.body.dataset.hideFab).toBe("true");

    const btnMarkPending = screen.getByRole("button", { name: /marcar pendientes/i });
    fireEvent.click(btnMarkPending);

    const btnVerifyBatch = await screen.findByRole("button", { name: /verificar \(2\)/i });
    fireEvent.click(btnVerifyBatch);

    expect(await screen.findByText("Confirmar verificación masiva")).toBeInTheDocument();

    const btnConfirm = screen.getByRole("button", { name: /confirmar verificación/i });
    fireEvent.click(btnConfirm);

    await waitFor(() => {
      expect(mockVerificarCobrosLote).toHaveBeenCalledWith(
        expect.arrayContaining(["cobro-1", "cobro-2"]),
        true,
        "u-owner",
      );
    });
  }, 15000);

  it("opens the Route Sheet / Portfolio PDF modal when clicking Hoja de Ruta PDF", async () => {
    render(<CobrosPage />);

    const btnPdf = await screen.findByRole("button", { name: /hoja de ruta pdf/i });
    expect(btnPdf).toBeInTheDocument();
    fireEvent.click(btnPdf);

    const modalTitles = await screen.findAllByText(/hoja de ruta — cartera de cobro/i);
    expect(modalTitles[0]).toBeInTheDocument();
  });
});
