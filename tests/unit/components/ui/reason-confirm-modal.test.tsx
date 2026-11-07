import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ReasonConfirmModal } from "@/components/ui/reason-confirm-modal";

describe("ReasonConfirmModal", () => {
  it("renders with custom title, field label, and placeholder", () => {
    const onReasonChange = vi.fn();
    const onConfirm = vi.fn();
    const onClose = vi.fn();

    render(
      <ReasonConfirmModal
        open={true}
        title="Cancelar pedido especial"
        fieldLabel="Motivo justificado"
        placeholder="Ingrese detalles..."
        reason="Cliente solicitó anulación"
        onReasonChange={onReasonChange}
        onConfirm={onConfirm}
        onClose={onClose}
        confirmText="Confirmar Anulación"
      />,
    );

    expect(screen.getByText("Cancelar pedido especial")).toBeInTheDocument();
    expect(screen.getByText("Motivo justificado")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Cliente solicitó anulación")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Confirmar Anulación" })).toBeInTheDocument();
  });

  it("handles input change and confirm button click", () => {
    const onReasonChange = vi.fn();
    const onConfirm = vi.fn();
    const onClose = vi.fn();

    render(
      <ReasonConfirmModal
        open={true}
        title="Rechazo"
        fieldLabel="Motivo"
        reason=""
        onReasonChange={onReasonChange}
        onConfirm={onConfirm}
        onClose={onClose}
      />,
    );

    const textarea = screen.getByRole("textbox");
    fireEvent.change(textarea, { target: { value: "Nuevo motivo" } });
    expect(onReasonChange).toHaveBeenCalledWith("Nuevo motivo");

    const confirmBtn = screen.getByRole("button", { name: "Confirmar" });
    fireEvent.click(confirmBtn);
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it("disables confirm button while processing", () => {
    render(
      <ReasonConfirmModal
        open={true}
        title="Rechazo"
        fieldLabel="Motivo"
        reason=""
        processing={true}
        onReasonChange={() => {}}
        onConfirm={() => {}}
        onClose={() => {}}
      />,
    );

    expect(screen.getByRole("button", { name: "Confirmar" })).toBeDisabled();
  });
});
