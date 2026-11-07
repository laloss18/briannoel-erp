import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ReceiptModal } from "@/components/payments/receipt-modal";
import type { Payment, Customer } from "@/types";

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
  verificado: true,
  verificado_por: "u-admin",
  verificado_at: "2026-10-22T15:00:00Z",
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

const mockCustomer: Customer = {
  id: "cli-1",
  user_id: "u-1",
  nombre: "Bodega La Fe",
  cedula_tipo: "J",
  cedula_numero: "301234560",
  telefono: "04122003719",
  direccion: "Calle 1",
  latitud: 10,
  longitud: -66,
  ubicacion_fuente: "gps",
  limite_credito: 100,
  score_crediticio: 80,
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

describe("ReceiptModal", () => {
  it("displays receipt summary and customer details", () => {
    render(
      <ReceiptModal
        isOpen={true}
        onClose={() => {}}
        cobro={mockPayment}
        cliente={mockCustomer}
        cobradorNombre="Carlos Ruiz"
      />,
    );

    expect(screen.getAllByText(/comprobante de cobro/i).length).toBeGreaterThan(0);
    expect(screen.getByText("Bodega La Fe")).toBeInTheDocument();
    expect(screen.getByText("$50.00")).toBeInTheDocument();
    expect(screen.getByText("REC-00123")).toBeInTheDocument();
  });

  it("offers WhatsApp sharing link for customer", () => {
    render(
      <ReceiptModal
        isOpen={true}
        onClose={() => {}}
        cobro={mockPayment}
        cliente={mockCustomer}
      />,
    );

    const waLink = screen.getByRole("link", { name: /enviar por whatsapp/i });
    expect(waLink).toHaveAttribute("href", expect.stringContaining("https://wa.me/584122003719"));
  });

  it("copies receipt text to clipboard", async () => {
    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, {
      clipboard: {
        writeText: writeTextMock,
      },
    });

    render(
      <ReceiptModal
        isOpen={true}
        onClose={() => {}}
        cobro={mockPayment}
        cliente={mockCustomer}
      />,
    );

    const copyBtn = screen.getByRole("button", { name: /copiar comprobante/i });
    fireEvent.click(copyBtn);

    expect(writeTextMock).toHaveBeenCalled();
    expect(await screen.findByText(/copiado/i)).toBeInTheDocument();
  });
});
