import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ClienteCard } from "./cliente-card";
import type { Cliente, Zona } from "@/types";

const mockCliente: Cliente = {
  id: "cli-1",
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
      />
    );
    expect(screen.getByText("Abasto San José")).toBeInTheDocument();
    expect(screen.getByText(/av\. principal local 4/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /más opciones/i })).toBeInTheDocument();
  });
});
