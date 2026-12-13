import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useRouter } from "next/navigation";
import { formatOrderShortId } from "@/lib/domain/orders";
import { OrderCard } from "@/components/orders/order-card";
import type { Order } from "@/types";

const mockOrder: Order = {
  id: "ped-101",
  cliente_id: "cli-1",
  producto: "Galletas Trigo de Oro 90g",
  tipo_venta: "credito",
  precio_unitario_usd: 15,
  cantidad: 3,
  subtotal_usd: 45,
  descuento_usd: 0,
  iva_pct: 16,
  iva_usd: 6.2,
  recargo_mora_usd: 0,
  monto_total_usd: 45,
  estado: "captado",
  motivo_rechazo: null,
  supervisor_id: null,
  promotor_id: "u-1",
  cobrador_asignado_id: null,
  tasa_bcv: 40,
  monto_pagado_usd: 0,
  deuda_estado: "pendiente",
  dias_credito: 15,
  fecha_pedido: "2026-10-18T10:00:00Z",
  fecha_entrega: null,
  fecha_vencimiento: "2026-11-02T10:00:00Z",
  version: 1,
  created_at: "2026-10-18T10:00:00Z",
  updated_at: "2026-10-18T10:00:00Z",
  deleted_at: null,
};

describe("OrderCard", () => {
  it("hides dollar amounts when verMontos is false (for promotor)", () => {
    render(<OrderCard pedido={mockOrder} clienteNombre="Bodega Central" verMontos={false} />);
    expect(screen.getByText("Bodega Central")).toBeInTheDocument();
    expect(screen.queryByText("$45.00")).not.toBeInTheDocument();
  });

  it("shows total and debt when verMontos is true", () => {
    render(<OrderCard pedido={mockOrder} clienteNombre="Bodega Central" verMontos={true} />);
    expect(screen.getAllByText("$45.00").length).toBeGreaterThan(0);
  });

  it("does not show 'Aún sin entregar' when order is paid in full", () => {
    const paidOrder: Order = {
      ...mockOrder,
      id: "ped-pagado",
      tipo_venta: "contado",
      tipo_venta_original: "contado",
      estado: "cerrado",
      deuda_estado: "pagado",
      monto_pagado_usd: 45,
      fecha_entrega: "2026-10-18T10:00:00Z",
    };
    render(<OrderCard pedido={paidOrder} clienteNombre="Bodega Central" verMontos={true} />);
    expect(screen.queryByText(/Aún sin entregar/i)).not.toBeInTheDocument();
    expect(screen.getAllByText(/Pagado/i).length).toBeGreaterThan(0);
  });

  it("renders a single non-redundant 'Pagado' indicator for fully paid orders", () => {
    const paidOrder: Order = {
      ...mockOrder,
      id: "ped-pagado-credito",
      tipo_venta: "credito",
      estado: "cerrado",
      deuda_estado: "pagado",
      monto_pagado_usd: 45,
      fecha_entrega: "2026-10-18T10:00:00Z",
    };
    render(<OrderCard pedido={paidOrder} clienteNombre="Bodega Central" verMontos={true} />);
    expect(screen.getByText(/Crédito/i)).toBeInTheDocument();
    expect(screen.getAllByText(/^Pagado$/i).length).toBeGreaterThan(0);
  });

  it("never displays 'Pagado' indicator if order has outstanding balance even if deuda_estado or estado is misconfigured", () => {
    const orderWithDebt: Order = {
      ...mockOrder,
      id: "ped-con-deuda",
      monto_total_usd: 7,
      monto_pagado_usd: 0,
      estado: "cerrado",
      deuda_estado: "pagado",
    };
    render(<OrderCard pedido={orderWithDebt} clienteNombre="Mercadito El Primo" verMontos={true} />);
    expect(screen.queryByTestId("order-paid-banner")).not.toBeInTheDocument();
    expect(screen.getByText(/Saldo|Por cobrar/i)).toBeInTheDocument();
  });

  it("displays short order ID and clean date without redundant prefixes", () => {
    render(<OrderCard pedido={mockOrder} clienteNombre="Bodega Central" verMontos={true} />);
    expect(screen.getByText(formatOrderShortId(mockOrder.id))).toBeInTheDocument();
    expect(screen.queryByText(/Pedido 18\/10\/2026/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Entregado 18\/10\/2026/i)).not.toBeInTheDocument();
  });

  it("displays numeric correlative (#0042) when numero_pedido is present", () => {
    render(
      <OrderCard
        pedido={{ ...mockOrder, numero_pedido: 42 }}
        clienteNombre="Bodega Central"
        verMontos={true}
      />,
    );
    expect(screen.getByText("#0042")).toBeInTheDocument();
  });

  it("displays requested prize chip when con_premio is active", () => {
    render(
      <OrderCard
        pedido={{
          ...mockOrder,
          con_premio: true,
          premio_solicitado_id: "pr-1",
          premio_solicitado_nombre: "Juego de ollas",
        }}
        clienteNombre="Bodega Central"
        verMontos={true}
      />,
    );
    expect(screen.getByTestId("order-requested-prize-chip")).toHaveTextContent("Juego de ollas");
  });

  it("displays structured financial breakdown (Total, Pagado, Saldo)", () => {
    render(<OrderCard pedido={mockOrder} clienteNombre="Bodega Central" verMontos={true} />);
    expect(screen.getByText(/Total:/i)).toBeInTheDocument();
    expect(screen.getByText(/Saldo:/i)).toBeInTheDocument();
  });

  it("displays due date when pending", () => {
    render(<OrderCard pedido={mockOrder} clienteNombre="Bodega Central" verMontos={true} />);
    expect(screen.getByText(/Vence/i)).toBeInTheDocument();
  });

  it("displays overdue status when overdue", () => {
    const overdueOrder: Order = {
      ...mockOrder,
      deuda_estado: "vencido",
      fecha_vencimiento: "2026-10-20T10:00:00Z",
    };
    render(<OrderCard pedido={overdueOrder} clienteNombre="Bodega Central" verMontos={true} />);
    const dueDate = screen.getByText("20/10/2026");
    expect(dueDate).toBeInTheDocument();
    expect(dueDate).toHaveClass("text-danger");
  });

  it("renders 1-tap contact buttons when phone is provided", () => {
    render(
      <OrderCard
        pedido={mockOrder}
        clienteNombre="Bodega Central"
        clienteTelefono="04122003719"
        verMontos={true}
      />,
    );
    expect(screen.getByRole("button", { name: "Contactar a Bodega Central" })).toBeInTheDocument();
  });

  it("renders selection mode with accessible checkbox", () => {
    const onToggle = vi.fn();
    const overdueOrder: Order = {
      ...mockOrder,
      deuda_estado: "vencido",
      fecha_vencimiento: "2026-10-20T10:00:00Z",
    };
    render(
      <OrderCard
        pedido={overdueOrder}
        clienteNombre="Bodega Central"
        verMontos={true}
        modoSeleccion={true}
        seleccionable={true}
        seleccionado={true}
        onToggleSeleccion={onToggle}
        cobradorNombre="Carlos Cobrador"
      />,
    );

    const checkbox = screen.getByRole("checkbox", { name: /Seleccionar pedido de Bodega Central/i });
    expect(checkbox).toBeInTheDocument();
    expect(checkbox).toHaveAttribute("aria-checked", "true");
    const banner = screen.getByTestId("order-collector-banner");
    expect(banner).toBeInTheDocument();
  });

  it("suppresses collector from card visual in default view", () => {
    const orderWithCollector: Order = {
      ...mockOrder,
      fecha_vencimiento: "2026-11-15T00:00:00Z",
    };
    render(
      <OrderCard
        pedido={orderWithCollector}
        clienteNombre="Bodega Central"
        verMontos={true}
        cobradorNombre="Pedro Ramírez"
      />,
    );

    const banner = screen.getByTestId("order-collector-banner");
    expect(banner).toBeInTheDocument();
    expect(banner).not.toHaveTextContent("Pedro Ramírez");

    // Verify collector is NOT in the status badges row
    const statusBadge = screen.getByTestId("order-status-badge");
    expect(statusBadge.parentElement).not.toHaveTextContent("Pedro Ramírez");
  });

  it("does not render collector when no collector is assigned to the order", () => {
    render(
      <OrderCard
        pedido={mockOrder}
        clienteNombre="Bodega Central"
        verMontos={true}
        cobradorNombre={null}
      />,
    );

    const banner = screen.getByTestId("order-collector-banner");
    expect(banner).toBeInTheDocument();
    expect(banner).not.toHaveTextContent("Sin asignar");
    expect(banner).not.toHaveTextContent("Pedro Ramírez");
  });

  it("displays numerical zero in Saldo when balance is zero", () => {
    const paidOrder: Order = {
      ...mockOrder,
      monto_total_usd: 10,
      monto_pagado_usd: 10,
      deuda_estado: "pagado",
    };
    render(
      <OrderCard
        pedido={paidOrder}
        clienteNombre="Bodega Central"
        verMontos={true}
      />,
    );

    expect(screen.getByText(/Saldo:/i)).toBeInTheDocument();
    expect(screen.getByText("$0.00")).toBeInTheDocument();
  });

  it("displays quantity inside details card and timestamp with date and time", () => {
    const orderWithTimestamp: Order = {
      ...mockOrder,
      fecha_pedido: "2026-10-29T15:30:00Z",
      cantidad: 5,
    };
    render(
      <OrderCard
        pedido={orderWithTimestamp}
        clienteNombre="Bodega Central"
        verMontos={true}
      />,
    );

    expect(screen.getByText(/5 unidades/i)).toBeInTheDocument();
    expect(screen.queryByText(/Trigo de Oro/i)).not.toBeInTheDocument();
  });

  it("renders units count and expiration date in clean operational cluster", () => {
    const orderWithDetails: Order = {
      ...mockOrder,
      cantidad: 4,
      fecha_vencimiento: "2026-11-15T00:00:00Z",
    };
    render(
      <OrderCard
        pedido={orderWithDetails}
        clienteNombre="Bodega Central"
        verMontos={true}
        cobradorNombre="Pedro Ramírez"
      />,
    );

    expect(screen.getByText(/4 unidades/i)).toBeInTheDocument();
    expect(screen.getByText(/Vence:/i)).toBeInTheDocument();
    expect(screen.getByText(/15\/11\/2026/)).toBeInTheDocument();
  });

  it("suppresses divider under summary when there is no collection button and shows it when collectible", () => {
    const nonCollectibleOrder: Order = {
      ...mockOrder,
      estado: "cancelado",
      monto_total_usd: 10,
      monto_pagado_usd: 0,
      deuda_estado: "pendiente",
    };
    const { rerender } = render(
      <OrderCard
        pedido={nonCollectibleOrder}
        clienteNombre="Bodega Central"
        verMontos={true}
      />,
    );

    // No collection button and no action divider
    expect(screen.queryByRole("button", { name: /Cobrar/i })).not.toBeInTheDocument();

    const collectibleOrder: Order = {
      ...mockOrder,
      estado: "entregado",
      monto_total_usd: 10,
      monto_pagado_usd: 0,
      deuda_estado: "pendiente",
    };
    rerender(
      <OrderCard
        pedido={collectibleOrder}
        clienteNombre="Bodega Central"
        verMontos={true}
        onCobrar={vi.fn()}
      />,
    );

    const cobrarBtn = screen.getByRole("button", { name: /Cobrar/i });
    expect(cobrarBtn).toBeInTheDocument();
    expect(screen.getByTestId("order-actions").className).toContain("border-t");
  });

  it("renders order ID in a rounded pill chip (rounded-full)", () => {
    render(
      <OrderCard
        pedido={mockOrder}
        clienteNombre="Bodega Central"
        verMontos={true}
      />,
    );

    const idChip = screen.getByText(formatOrderShortId(mockOrder.id));
    expect(idChip).toBeInTheDocument();
    expect(idChip.className).toContain("rounded-full");
  });

  it("does not render a separator dot next to sale type badge", () => {
    const { container } = render(
      <OrderCard
        pedido={mockOrder}
        clienteNombre="Bodega Central"
        verMontos={true}
      />,
    );

    expect(screen.getByText(/Crédito/i)).toBeInTheDocument();
    expect(container.textContent).toContain("Crédito · 3 unidades");
  });

  it("navigates to order detail when clicking or tapping the card", () => {
    const mockPush = vi.fn();
    vi.mocked(useRouter).mockReturnValue({
      push: mockPush,
      replace: vi.fn(),
      prefetch: vi.fn(),
      back: vi.fn(),
      forward: vi.fn(),
      refresh: vi.fn(),
    } as unknown as ReturnType<typeof useRouter>);

    render(
      <OrderCard
        pedido={mockOrder}
        clienteNombre="Bodega Central"
        verMontos={true}
      />,
    );

    const card = screen.getByTestId("order-card");
    fireEvent.click(card);

    expect(mockPush).toHaveBeenCalledWith(`/pedidos/${mockOrder.id}`);
  });

  it("does not navigate to order detail when clicking on card action buttons", () => {
    const mockPush = vi.fn();
    const mockCobrar = vi.fn();
    vi.mocked(useRouter).mockReturnValue({
      push: mockPush,
      replace: vi.fn(),
      prefetch: vi.fn(),
      back: vi.fn(),
      forward: vi.fn(),
      refresh: vi.fn(),
    } as unknown as ReturnType<typeof useRouter>);

    const collectibleOrder: Order = {
      ...mockOrder,
      estado: "entregado",
      deuda_estado: "pendiente",
      monto_total_usd: 50,
      monto_pagado_usd: 0,
    };

    render(
      <OrderCard
        pedido={collectibleOrder}
        clienteNombre="Bodega Central"
        verMontos={true}
        onCobrar={mockCobrar}
      />,
    );

    const cobrarBtn = screen.getByRole("button", { name: /Cobrar/i });
    fireEvent.click(cobrarBtn);

    expect(mockCobrar).toHaveBeenCalledWith(collectibleOrder);
    expect(mockPush).not.toHaveBeenCalled();
  });

  it("renders expiration metadata cleanly in the clean financial banner", () => {
    const orderWithCollector: Order = {
      ...mockOrder,
      cobrador_asignado_id: "u-cobr",
      fecha_vencimiento: "2026-11-13",
      monto_pagado_usd: 0,
      monto_total_usd: 10,
    };

    render(
      <OrderCard
        pedido={orderWithCollector}
        clienteNombre="Abastos Prebo Norte"
        cobradorNombre="Luis Hernández"
        verMontos={true}
      />,
    );

    const banner = screen.getByTestId("order-collector-banner");
    expect(banner).toBeInTheDocument();

    expect(screen.getByText(/Vence:/i)).toBeInTheDocument();
    expect(screen.getByText(/13\/11\/2026/)).toBeInTheDocument();
  });

  it("omits contact slot and renders full-width Cobrar button when hideContactSlot is true", () => {
    const collectibleOrder: Order = {
      ...mockOrder,
      estado: "entregado",
      monto_total_usd: 15,
      monto_pagado_usd: 5,
      deuda_estado: "pagando",
    };

    const { rerender } = render(
      <OrderCard
        pedido={collectibleOrder}
        clienteNombre="Abasto La Milagrosa"
        verMontos={true}
        hideContactSlot={true}
        onCobrar={vi.fn()}
      />,
    );

    expect(screen.queryByText(/Sin contacto/i)).not.toBeInTheDocument();
    const cobrarBtn = screen.getByRole("button", { name: /Cobrar \$10\.00/i });
    expect(cobrarBtn).toBeInTheDocument();
    expect(cobrarBtn.className).toContain("w-full");

    // When order has no applicable action (already paid), order-actions container is omitted
    rerender(
      <OrderCard
        pedido={{ ...collectibleOrder, monto_pagado_usd: 15, deuda_estado: "pagado" }}
        clienteNombre="Abasto La Milagrosa"
        verMontos={true}
        hideContactSlot={true}
        onCobrar={vi.fn()}
      />,
    );

    expect(screen.queryByTestId("order-actions")).not.toBeInTheDocument();
  });

  it("renders quick direct action buttons for editing and return when props are provided", () => {
    const onEditar = vi.fn();
    const onDevolucion = vi.fn();

    const deliveredOrder: Order = {
      ...mockOrder,
      estado: "entregado",
      monto_total_usd: 45,
      monto_pagado_usd: 15,
      deuda_estado: "pagando",
    };

    render(
      <OrderCard
        pedido={deliveredOrder}
        clienteNombre="Abasto La Milagrosa"
        onEditar={onEditar}
        onDevolucion={onDevolucion}
      />,
    );

    const editBtn = screen.getByRole("button", { name: /Editar pedido/i });
    expect(editBtn).toBeInTheDocument();
    fireEvent.click(editBtn);
    expect(onEditar).toHaveBeenCalledWith(deliveredOrder);

    const returnBtn = screen.getByRole("button", { name: /Registrar devolución pedido/i });
    expect(returnBtn).toBeInTheDocument();
    fireEvent.click(returnBtn);
    expect(onDevolucion).toHaveBeenCalledWith(deliveredOrder);
  });
});
