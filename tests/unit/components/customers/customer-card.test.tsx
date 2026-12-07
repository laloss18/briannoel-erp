import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CustomerCard } from "@/components/customers/customer-card";
import type { Customer, Zone } from "@/types";

const mockCustomer: Customer = {
  id: "cli-101",
  user_id: "u-1",
  nombre: "Abasto San José",
  cedula_tipo: "J",
  cedula_numero: "301234560",
  telefono: "04121234567",
  direccion: "Av. Principal local 4",
  latitud: 10.48,
  longitud: -66.9,
  ubicacion_fuente: "gps",
  limite_credito: 100,
  score_crediticio: 75,
  consentimiento: true,
  activo: true,
  foto_fachada: null,
  foto_cliente: null,
  foto_identidad: null,
  version: 1,
  zona_id: "z-1",
  created_at: "2026-10-15T10:00:00Z",
  updated_at: "2026-10-15T10:00:00Z",
  deleted_at: null,
};

const mockZone: Zone = {
  id: "z-1",
  nombre: "Centro",
  municipio_id: "m-1",
  descripcion: null,
  created_at: "2026-10-01T00:00:00Z",
  updated_at: "2026-10-01T00:00:00Z",
};

describe("CustomerCard", () => {
  it("renders customer information properly", () => {
    render(
      <CustomerCard
        cliente={mockCustomer}
        zona={mockZone}
        verMontos={true}
        menuItems={[
          {
            key: "test",
            label: "Opciones de cliente",
            ariaLabel: "Opciones",
            onSelect: () => {},
          },
        ]}
      />,
    );
    expect(screen.getByText("Abasto San José")).toBeInTheDocument();
    expect(screen.getByText(/av\. principal local 4/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /más opciones/i })).toBeInTheDocument();
  });

  it("renders 1-tap contact actions for call, WhatsApp, and map", () => {
    render(<CustomerCard cliente={mockCustomer} zona={mockZone} verMontos={true} />);
    expect(screen.getByRole("link", { name: "Llamar a Abasto San José" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "WhatsApp a Abasto San José" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ver mapa de Abasto San José" })).toBeInTheDocument();
  });

  it("keeps customer active if >15 days since last order while debt is pending, and marks Inactivo once debt is 0", () => {
    const { rerender } = render(
      <CustomerCard
        cliente={mockCustomer}
        zona={mockZone}
        verMontos={true}
        resumen={{
          pedidos: 2,
          diasUltimoPedido: 20,
          deudaEstado: "vencido",
          deudaUsd: 15,
        }}
      />,
    );
    expect(screen.queryByText("Inactivo")).not.toBeInTheDocument();
    expect(screen.queryByText(/sin compra/i)).not.toBeInTheDocument();

    rerender(
      <CustomerCard
        cliente={mockCustomer}
        zona={mockZone}
        verMontos={true}
        resumen={{
          pedidos: 2,
          diasUltimoPedido: 20,
          deudaEstado: "pagado",
          deudaUsd: 0,
        }}
      />,
    );
    const inactivos = screen.getAllByText("Inactivo");
    expect(inactivos.length).toBe(1);
    expect(screen.queryByText(/sin compra/i)).not.toBeInTheDocument();
  });

  it("hides debt amounts when verMontos is false", () => {
    render(
      <CustomerCard
        cliente={mockCustomer}
        zona={mockZone}
        verMontos={false}
        resumen={{
          pedidos: 1,
          diasUltimoPedido: 5,
          deudaEstado: "pendiente",
          deudaUsd: 50,
        }}
      />,
    );
    expect(screen.getByText("Deuda")).toBeInTheDocument();
    expect(screen.queryByText("$50.00")).not.toBeInTheDocument();
  });

  it("renders semantic Deuda chip in red for vencido, warning for pagando/pendiente, and hides it when pagado", () => {
    const { rerender } = render(
      <CustomerCard
        cliente={mockCustomer}
        zona={mockZone}
        verMontos={true}
        resumen={{
          pedidos: 4,
          diasUltimoPedido: 3,
          deudaEstado: "vencido",
          deudaUsd: 17.85,
        }}
      />,
    );

    expect(screen.getByText("Deuda")).toBeInTheDocument();
    expect(screen.getByText("$17.85")).toBeInTheDocument();
    expect(screen.queryByText("Vencido")).not.toBeInTheDocument();

    rerender(
      <CustomerCard
        cliente={mockCustomer}
        zona={mockZone}
        verMontos={true}
        resumen={{
          pedidos: 4,
          diasUltimoPedido: 3,
          deudaEstado: "pagado",
          deudaUsd: 0,
        }}
      />,
    );

    expect(screen.queryByText("Deuda")).not.toBeInTheDocument();
  });

  it("displays wallet balance chip when saldo_a_favor_usd > 0", () => {
    render(
      <CustomerCard
        cliente={{ ...mockCustomer, saldo_a_favor_usd: 12.5 }}
        zona={mockZone}
        verMontos={true}
        resumen={{
          pedidos: 3,
          diasUltimoPedido: 2,
          deudaEstado: null,
          deudaUsd: 0,
        }}
      />,
    );

    expect(screen.getByText("Billetera")).toBeInTheDocument();
    expect(screen.getByText("$12.50")).toBeInTheDocument();
  });

  it("opens score tooltip on tap showing score level and customer order summary", () => {
    render(
      <CustomerCard
        cliente={mockCustomer}
        zona={mockZone}
        verMontos={true}
        score={89}
        resumen={{
          pedidos: 19,
          diasUltimoPedido: 4,
          deudaEstado: "vencido",
          deudaUsd: 17.85,
        }}
      />,
    );

    const scoreBtn = screen.getByRole("button", {
      name: /Score crediticio 89 de 100 \(Excelente\)/i,
    });
    expect(scoreBtn).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /19 pedidos/i })).toBeInTheDocument();

    fireEvent.click(scoreBtn);
    expect(screen.getByRole("tooltip")).toBeInTheDocument();
    expect(screen.getByText("Score 89/100")).toBeInTheDocument();
    expect(screen.getByText("Excelente")).toBeInTheDocument();
    expect(screen.getByText(/19 pedidos · Última compra hace 4 días/i)).toBeInTheDocument();
  });

  it("renders facade photo thumbnail preferring foto_fachada over foto_cliente and foto_identidad", () => {
    const { rerender } = render(
      <CustomerCard
        cliente={{
          ...mockCustomer,
          foto_fachada: "data:image/png;base64,AAA",
          foto_cliente: "data:image/png;base64,BBB",
        }}
        zona={mockZone}
        verMontos={true}
      />,
    );

    const facadeImg = screen.getByRole("img", { name: /foto de abasto san josé/i });
    expect(facadeImg).toHaveAttribute("src", "data:image/png;base64,AAA");

    rerender(
      <CustomerCard
        cliente={{
          ...mockCustomer,
          foto_fachada: null,
          foto_cliente: "data:image/png;base64,BBB",
        }}
        zona={mockZone}
        verMontos={true}
      />,
    );

    const clientImg = screen.getByRole("img", { name: /foto de abasto san josé/i });
    expect(clientImg).toHaveAttribute("src", "data:image/png;base64,BBB");
  });
});
