import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CobroCard } from "./cobro-card";
import type { Cobro } from "@/types";

const mockCobro: Cobro = {
  id: "cobro-1",
  pedido_id: "ped-100",
  cliente_id: "cli-1",
  monto: 2000,
  moneda: "VES",
  tasa_aplicada: 40,
  monto_usd: 50,
  metodo_pago: "pago_movil",
  banco_emisor: "Banesco",
  numero_transaccion: "123456",
  numero_recibo: "REC-00123",
  verificado: false,
  verificado_por: null,
  verificado_at: null,
  registrado_por: "u-1",
  supervisor_id: null,
  cobrador_id: null,
  editado_por: null,
  editado_en: null,
  fecha_cobro: "2026-10-22T14:30:00Z",
  deleted_at: null,
  created_at: "2026-10-22T14:30:00Z",
  updated_at: "2026-10-22T14:30:00Z",
};

describe("CobroCard", () => {
  it("renders client, receipt, amount and payment method correctly", () => {
    render(
      <CobroCard
        cobro={mockCobro}
        clienteNombre="Abasto San José"
        nombrePerfil={() => "Pedro Pérez"}
      />
    );

    expect(screen.getByText("Abasto San José")).toBeInTheDocument();
    expect(screen.getByText("REC-00123")).toBeInTheDocument();
    expect(screen.getByText("$50.00")).toBeInTheDocument();
    expect(screen.getByText(/Pago Móvil/i)).toBeInTheDocument();
    expect(screen.getByText("Sin verificar")).toBeInTheDocument();
  });

  it("handles verification action when user has permissions", () => {
    const onVerificar = vi.fn();
    render(
      <CobroCard
        cobro={mockCobro}
        clienteNombre="Abasto San José"
        nombrePerfil={() => "Pedro Pérez"}
        puedeVerificar={true}
        onAlternarVerificado={onVerificar}
      />
    );

    const btn = screen.getByRole("button", { name: /verificar cobro de abasto san josé/i });
    expect(btn).toBeInTheDocument();
    btn.click();
    expect(onVerificar).toHaveBeenCalledWith(mockCobro);
  });

  it("permite seleccionar cobro cuando modoSeleccion está activo", () => {
    const onToggleSeleccion = vi.fn();
    render(
      <CobroCard
        cobro={mockCobro}
        clienteNombre="Abasto San José"
        nombrePerfil={() => "Pedro Pérez"}
        modoSeleccion={true}
        seleccionado={false}
        onToggleSeleccion={onToggleSeleccion}
      />
    );

    const checkbox = screen.getByRole("checkbox", { name: /seleccionar cobro de abasto san josé/i });
    expect(checkbox).toBeInTheDocument();
    expect(checkbox).toHaveAttribute("aria-checked", "false");

    checkbox.click();
    expect(onToggleSeleccion).toHaveBeenCalledWith(mockCobro);
  });
});
