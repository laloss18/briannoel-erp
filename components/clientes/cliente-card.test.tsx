import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ClienteCard } from "./cliente-card";
import { idCorto } from "@/lib/pedidos";
import type { Cliente, Zona } from "@/types";

const mockCliente: Cliente = {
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

const mockZona: Zona = {
  id: "z-1",
  nombre: "Centro",
  municipio_id: "m-1",
  descripcion: null,
  created_at: "2026-10-01T00:00:00Z",
  updated_at: "2026-10-01T00:00:00Z",
};

describe("ClienteCard", () => {
  it("renders client information properly", () => {
    render(
      <ClienteCard
        cliente={mockCliente}
        zona={mockZona}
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
    expect(screen.getByText(idCorto(mockCliente.id))).toBeInTheDocument();
  });

  it("renderiza botones de contacto 1-tap de llamada, WhatsApp y mapa", () => {
    render(<ClienteCard cliente={mockCliente} zona={mockZona} verMontos={true} />);
    expect(screen.getByRole("link", { name: "Llamar a Abasto San José" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "WhatsApp a Abasto San José" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ver mapa de Abasto San José" })).toBeInTheDocument();
  });

  it("no duplica el badge de Inactivo si activo=false y pasan >15 días sin pedido", () => {
    const clienteInactivo: Cliente = { ...mockCliente, activo: false };
    render(
      <ClienteCard
        cliente={clienteInactivo}
        zona={mockZona}
        verMontos={true}
        resumen={{
          pedidos: 2,
          montoTotalUsd: 100,
          saldoPendienteUsd: 0,
          diasUltimoPedido: 20,
          deudaEstado: null,
          deudaUsd: 0,
        }}
      />,
    );
    const inactivos = screen.getAllByText("Inactivo");
    expect(inactivos.length).toBe(1);
  });

  it("oculta montos de deuda cuando verMontos es false", () => {
    render(
      <ClienteCard
        cliente={mockCliente}
        zona={mockZona}
        verMontos={false}
        resumen={{
          pedidos: 1,
          montoTotalUsd: 100,
          saldoPendienteUsd: 50,
          diasUltimoPedido: 5,
          deudaEstado: "pendiente",
          deudaUsd: 50,
        }}
      />,
    );
    expect(screen.queryByText("$50.00")).not.toBeInTheDocument();
  });
});
