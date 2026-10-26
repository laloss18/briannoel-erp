import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ClienteInfoHeader } from "./cliente-info-header";
import type { Cliente } from "@/types";

const mockClienteManual: Cliente = {
  id: "c-manual",
  user_id: "u-1",
  nombre: "Panadería El Sol",
  telefono: "+584141112233",
  cedula_tipo: "V",
  cedula_numero: "12345678",
  direccion: "Calle 10, local 5",
  latitud: 10.25,
  longitud: -67.6,
  ubicacion_fuente: "manual",
  zona_id: "z-1",
  limite_credito: 100,
  score_crediticio: null,
  consentimiento: true,
  activo: true,
  foto_fachada: null,
  foto_cliente: null,
  foto_identidad: null,
  version: 1,
  deleted_at: null,
  created_at: "2026-10-10T10:00:00Z",
  updated_at: "2026-10-10T10:00:00Z",
};

describe("ClienteInfoHeader", () => {
  it("no muestra el texto 'Ingresada manualmente' en el widget de ubicación", () => {
    render(
      <ClienteInfoHeader
        cliente={mockClienteManual}
        score={80}
        resumen={{ pedidos: 3, deudaUsd: 0, deudaEstado: null }}
        verMontos={true}
      />
    );

    expect(screen.getByText("Ubicación del cliente")).toBeInTheDocument();
    expect(screen.queryByText(/ingresada manualmente/i)).not.toBeInTheDocument();
  });
});
