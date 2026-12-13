import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CustomerInfoHeader } from "@/components/customers/customer-info-header";
import type { Customer } from "@/types";

const mockManualCustomer: Customer = {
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

describe("CustomerInfoHeader", () => {
  it("displays address once and offers button to open in Google Maps without redundancy", () => {
    render(
      <CustomerInfoHeader
        cliente={mockManualCustomer}
        score={80}
        resumen={{ pedidos: 3, deudaUsd: 0, deudaEstado: null }}
        verMontos={true}
      />,
    );

    expect(screen.getAllByText(mockManualCustomer.direccion).length).toBe(1);
    expect(screen.queryByText(/ingresada manualmente/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/10\.2500/)).not.toBeInTheDocument();
    expect(screen.queryByText(/-67\.6000/)).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /abrir ubicación.*en google maps/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /llamar a panadería el sol/i })).toBeInTheDocument();
    expect(screen.getByText("Límite de crédito")).toBeInTheDocument();
  });

  it("hides monetary amounts when verMontos is false (promotor role) while keeping debt status", () => {
    render(
      <CustomerInfoHeader
        cliente={mockManualCustomer}
        score={80}
        resumen={{ pedidos: 3, deudaUsd: 45, deudaEstado: "vencido" }}
        verMontos={false}
      />,
    );

    expect(screen.queryByText(/\$45/)).not.toBeInTheDocument();
    expect(screen.queryByText(/\$0\.00/)).not.toBeInTheDocument();
    expect(screen.queryByText("Límite de crédito")).not.toBeInTheDocument();
    expect(screen.getAllByText(/vencido/i).length).toBeGreaterThanOrEqual(1);
  });
});
