import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PaymentCard } from "@/components/payments/payment-card";
import type { Payment } from "@/types";

const mockPayment: Payment = {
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

describe("PaymentCard", () => {
  it("renders customer, receipt, amount, and payment method accurately", () => {
    render(
      <PaymentCard
        cobro={mockPayment}
        clienteNombre="Abasto San José"
        nombrePerfil={() => "Pedro Pérez"}
      />,
    );

    expect(screen.getByText("Abasto San José")).toBeInTheDocument();
    expect(screen.getByText("REC-00123")).toBeInTheDocument();
    expect(screen.getByText("$50.00")).toBeInTheDocument();
    expect(screen.getByText(/Pago Móvil/i)).toBeInTheDocument();
    expect(screen.getByText("Sin verificar")).toBeInTheDocument();
  });

  it("handles verification action when user has permissions", () => {
    const onVerify = vi.fn();
    render(
      <PaymentCard
        cobro={mockPayment}
        clienteNombre="Abasto San José"
        nombrePerfil={() => "Pedro Pérez"}
        puedeVerificar={true}
        onAlternarVerificado={onVerify}
      />,
    );

    const btn = screen.getByRole("button", { name: /verificar cobro de abasto san josé/i });
    expect(btn).toBeInTheDocument();
    btn.click();
    expect(onVerify).toHaveBeenCalledWith(mockPayment);
  });

  it("allows selecting payment when modoSeleccion is active", () => {
    const onToggleSelection = vi.fn();
    render(
      <PaymentCard
        cobro={mockPayment}
        clienteNombre="Abasto San José"
        nombrePerfil={() => "Pedro Pérez"}
        modoSeleccion={true}
        seleccionado={false}
        onToggleSeleccion={onToggleSelection}
      />,
    );

    const checkbox = screen.getByRole("checkbox", { name: /seleccionar cobro de abasto san josé/i });
    expect(checkbox).toBeInTheDocument();
    expect(checkbox).toHaveAttribute("aria-checked", "false");

    checkbox.click();
    expect(onToggleSelection).toHaveBeenCalledWith(mockPayment);
  });

  it("renders optimized layout in context='order_detail' without customer name", () => {
    render(
      <PaymentCard
        payment={mockPayment}
        context="order_detail"
        getProfileName={() => "Pedro Pérez"}
        orderTasaBcv={40}
      />,
    );

    expect(screen.queryByText("Abasto San José")).not.toBeInTheDocument();
    expect(screen.getByText("REC-00123")).toBeInTheDocument();
    expect(screen.getByText("$50.00")).toBeInTheDocument();
    expect(screen.getByText(/Cobrado por/i)).toBeInTheDocument();
    expect(screen.getByText(/Pedro Pérez/i)).toBeInTheDocument();
  });

  it("displays exact captured VES amount and historical rate for VES payments", () => {
    render(
      <PaymentCard
        payment={mockPayment}
        getProfileName={() => "Pedro Pérez"}
      />,
    );

    expect(screen.getByText("$50.00")).toBeInTheDocument();
    expect(screen.getByText("(Bs 2.000,00)")).toBeInTheDocument();
    expect(screen.getByText(/Tasa:\s+40\s+Bs\/\$/i)).toBeInTheDocument();
  });

  it("displays pure USD amount without inventing VES amounts for USD payments", () => {
    const usdPayment: Payment = {
      ...mockPayment,
      id: "cobro-usd",
      moneda: "USD",
      monto: 50,
      monto_usd: 50,
      tasa_aplicada: 42.5,
      metodo_pago: "efectivo_usd",
      banco_emisor: null,
      numero_transaccion: null,
    };

    render(
      <PaymentCard
        payment={usdPayment}
        getProfileName={() => "Pedro Pérez"}
      />,
    );

    expect(screen.getByText("$50.00")).toBeInTheDocument();
    expect(screen.queryByText(/Bs/i)).not.toBeNull(); // For "Tasa del día: 42,5 Bs/$"
    expect(screen.queryByText(/\(Bs/i)).not.toBeInTheDocument(); // No "(Bs ...)" amount!
    expect(screen.getByText(/Tasa del día:\s+42,5\s+Bs\/\$/i)).toBeInTheDocument();
  });
});
