import { render, screen } from "@testing-library/react";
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

  it("does not duplicate Inactive badge when activo=false and >15 days without purchase", () => {
    const inactiveCustomer: Customer = { ...mockCustomer, activo: false };
    render(
      <CustomerCard
        cliente={inactiveCustomer}
        zona={mockZone}
        verMontos={true}
        resumen={{
          pedidos: 2,
          diasUltimoPedido: 20,
          deudaEstado: null,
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
    expect(screen.queryByText("$50.00")).not.toBeInTheDocument();
  });
});
