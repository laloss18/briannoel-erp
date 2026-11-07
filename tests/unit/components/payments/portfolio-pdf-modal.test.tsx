import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PortfolioPdfModal } from "@/components/payments/portfolio-pdf-modal";
import type { Customer, Order, Payment, Profile, Zone } from "@/types";

const mockZones: Zone[] = [
  {
    id: "zone-1",
    nombre: "Zona Norte - Valencia",
    municipio_id: "m-1",
    descripcion: null,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  },
];

const mockCustomers: Customer[] = [
  {
    id: "cust-1",
    user_id: "prom-1",
    nombre: "Bodega La Bendición",
    telefono: "04121234567",
    cedula_tipo: "V",
    cedula_numero: "12345678",
    direccion: "Av. Bolívar #10",
    latitud: 10.1,
    longitud: -67.9,
    ubicacion_fuente: "gps",
    zona_id: "zone-1",
    limite_credito: 1000,
    score_crediticio: null,
    consentimiento: true,
    activo: true,
    foto_fachada: null,
    foto_cliente: null,
    foto_identidad: null,
    version: 1,
    deleted_at: null,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  },
];

const mockProfiles: Profile[] = [
  {
    id: "cobr-1",
    name: "Carlos Cobrador",
    role: "cobrador",
    email: "carlos@briannoel.com",
    phone: "04120001122",
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  },
];

const mockPayments: Payment[] = [
  {
    id: "pay-1",
    pedido_id: "order-1",
    cliente_id: "cust-1",
    registrado_por: "cobr-1",
    cobrador_id: "cobr-1",
    supervisor_id: null,
    monto: 16,
    moneda: "USD",
    monto_usd: 16,
    tasa_aplicada: 40,
    metodo_pago: "efectivo_usd",
    numero_transaccion: "EFEC-01",
    numero_recibo: "REC-01",
    banco_emisor: null,
    fecha_cobro: "2026-10-10T14:00:00Z",
    verificado: true,
    verificado_por: "admin-1",
    verificado_at: "2026-10-10T14:30:00Z",
    editado_por: null,
    editado_en: null,
    deleted_at: null,
    created_at: "2026-10-10T14:00:00Z",
    updated_at: "2026-10-10T14:00:00Z",
  },
];

const mockOrders: Order[] = [
  {
    id: "order-1",
    cliente_id: "cust-1",
    producto: "Galletas Trigo de Oro 90g",
    cantidad: 20,
    tipo_venta: "credito",
    precio_unitario_usd: 5,
    subtotal_usd: 100,
    descuento_usd: 0,
    iva_pct: 16,
    iva_usd: 13.79,
    recargo_mora_usd: 16,
    monto_total_usd: 116,
    monto_pagado_usd: 16,
    estado: "entregado",
    deuda_estado: "vencido",
    dias_credito: 15,
    fecha_pedido: "2026-10-01T08:00:00Z",
    fecha_entrega: "2026-10-02T10:00:00Z",
    fecha_vencimiento: "2026-10-17T10:00:00Z",
    promotor_id: "prom-1",
    supervisor_id: "sup-1",
    cobrador_asignado_id: "cobr-1",
    tasa_bcv: 40,
    motivo_rechazo: null,
    version: 1,
    deleted_at: null,
    created_at: "2026-10-01T08:00:00Z",
    updated_at: "2026-10-17T10:00:00Z",
  },
];

describe("PortfolioPdfModal", () => {
  it("renders collections sheet summary, customer route cards, and previous payments", () => {
    render(
      <PortfolioPdfModal
        open={true}
        onClose={vi.fn()}
        orders={mockOrders}
        customers={mockCustomers}
        zones={mockZones}
        payments={mockPayments}
        profiles={mockProfiles}
        currentExchangeRate={40}
      />,
    );

    expect(screen.getAllByText(/Hoja de Ruta/i)[0]).toBeInTheDocument();
    expect(screen.getByText("Bodega La Bendición")).toBeInTheDocument();
    expect(screen.getByText(/Av\. Bolívar #10/i)).toBeInTheDocument();
    expect(screen.getByText(/Saldo Total Exigible/i)).toBeInTheDocument();
    // Verifies previous payment is listed under order
    expect(screen.getByText(/Abonos previos \(1\):/i)).toBeInTheDocument();
    expect(screen.getByText(/EFEC-01/i)).toBeInTheDocument();
  });

  it("triggers isolated iframe printing when clicking print button", () => {
    const createElementSpy = vi.spyOn(document, "createElement");

    render(
      <PortfolioPdfModal
        open={true}
        onClose={vi.fn()}
        orders={mockOrders}
        customers={mockCustomers}
        zones={mockZones}
        payments={mockPayments}
        profiles={mockProfiles}
        currentExchangeRate={40}
      />,
    );

    const printButton = screen.getAllByRole("button", { name: /imprimir/i })[0];
    fireEvent.click(printButton);

    expect(createElementSpy).toHaveBeenCalledWith("iframe");
    createElementSpy.mockRestore();
  });

  it("opens a clean standalone document tab when clicking Vista PDF", () => {
    const mockOpen = vi.fn().mockReturnValue({
      document: {
        open: vi.fn(),
        write: vi.fn(),
        close: vi.fn(),
      },
    });
    vi.stubGlobal("open", mockOpen);

    render(
      <PortfolioPdfModal
        open={true}
        onClose={vi.fn()}
        orders={mockOrders}
        customers={mockCustomers}
        zones={mockZones}
        payments={mockPayments}
        profiles={mockProfiles}
        currentExchangeRate={40}
      />,
    );

    const pdfViewButton = screen.getAllByRole("button", { name: /vista pdf/i })[0];
    fireEvent.click(pdfViewButton);

    expect(mockOpen).toHaveBeenCalledWith("", "_blank");
    vi.unstubAllGlobals();
  });
});
