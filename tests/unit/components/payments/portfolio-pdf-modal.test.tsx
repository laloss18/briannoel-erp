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
    expect(screen.getAllByText("Bodega La Bendición")[0]).toBeInTheDocument();
    expect(screen.getAllByText(/Av\. Bolívar #10/i)[0]).toBeInTheDocument();
    expect(screen.getAllByText(/Exigible/i).length).toBeGreaterThanOrEqual(1);
    // Verifies previous payment is listed in a structured aligned table under the order
    expect(screen.getByText("Fecha")).toBeInTheDocument();
    expect(screen.getByText("Método")).toBeInTheDocument();
    expect(screen.getByText("Monto")).toBeInTheDocument();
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

  it("does not render Vista PDF button and optimizes single-order layout without duplicate balance", () => {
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

    expect(screen.queryByRole("button", { name: /vista pdf/i })).not.toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /imprimir/i }).length).toBeGreaterThanOrEqual(1);
    // Single-order card shows Exigible once in the header badge and Fact:/Abon: inline without repeating Resta:
    expect(screen.getAllByText(/Exigible/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText(/Resta:/i)).not.toBeInTheDocument();
  });

  it("opens searchable collector dropdown sorted alphabetically and multi-select zone popover", () => {
    const extraZones: Zone[] = [
      ...mockZones,
      {
        id: "zone-2",
        nombre: "Zona Sur - Naguanagua",
        municipio_id: "m-2",
        descripcion: null,
        created_at: "2026-01-01T00:00:00Z",
        updated_at: "2026-01-01T00:00:00Z",
      },
    ];
    const extraProfiles: Profile[] = [
      ...mockProfiles,
      {
        id: "cobr-2",
        name: "Andrés Cobrador",
        role: "cobrador",
        email: "andres@briannoel.com",
        phone: "04120001123",
        created_at: "2026-01-01T00:00:00Z",
        updated_at: "2026-01-01T00:00:00Z",
      },
    ];

    render(
      <PortfolioPdfModal
        open={true}
        onClose={vi.fn()}
        orders={mockOrders}
        customers={mockCustomers}
        zones={extraZones}
        payments={mockPayments}
        profiles={extraProfiles}
        currentExchangeRate={40}
      />,
    );

    // Open collector searchable popover
    fireEvent.click(screen.getByRole("button", { name: "Filtrar por cobrador" }));
    const collectorOptions = screen.getAllByRole("option");
    expect(collectorOptions[0]).toHaveTextContent("Todos los cobradores");
    expect(collectorOptions[1]).toHaveTextContent("Andrés Cobrador (cobrador)");
    expect(collectorOptions[2]).toHaveTextContent("Carlos Cobrador (cobrador)");

    // Open multi-select zone popover and select both zones
    fireEvent.click(screen.getByRole("button", { name: "Filtrar por zona" }));
    expect(screen.getByPlaceholderText("Buscar entre todas las zonas...")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Seleccionar todas/i }));
    expect(screen.getByRole("button", { name: "Filtrar por zona" })).toHaveTextContent("2 zonas");
  });

  it("supports due-date period selector, custom range, include prior overdue toggle, and sort selector", () => {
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

    // Default sort is due_date
    expect(screen.getByRole("button", { name: "Ordenar hoja de ruta" })).toHaveTextContent(
      "Vencimiento (más antiguo)",
    );

    // Select "Vence hoy" -> reveals "Incluir vencidos anteriores" toggle and shows period in header
    fireEvent.click(screen.getByRole("button", { name: "Filtrar por período de vencimiento" }));
    fireEvent.click(screen.getByRole("option", { name: "Vence hoy" }));
    expect(screen.getByLabelText("Incluir vencidos anteriores")).toBeInTheDocument();
    expect(screen.getAllByText(/Vence hoy/i).length).toBeGreaterThanOrEqual(2);

    // Select "Rango personalizado" -> reveals date inputs
    fireEvent.click(screen.getByRole("button", { name: "Filtrar por período de vencimiento" }));
    fireEvent.click(screen.getByRole("option", { name: "Rango personalizado" }));
    expect(screen.getByLabelText("Vencimiento desde")).toBeInTheDocument();
    expect(screen.getByLabelText("Vencimiento hasta")).toBeInTheDocument();

    // Change sort to "Mayor deuda"
    fireEvent.click(screen.getByRole("button", { name: "Ordenar hoja de ruta" }));
    fireEvent.click(screen.getByRole("option", { name: "Mayor deuda" }));
    expect(screen.getByRole("button", { name: "Ordenar hoja de ruta" })).toHaveTextContent(
      "Mayor deuda",
    );
  });
});
