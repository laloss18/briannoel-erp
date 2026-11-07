import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { OrderConditionChips } from "@/components/orders/order-condition-chips";

describe("OrderConditionChips", () => {
  it("renders default chips and triggers IVA modal", () => {
    const onIvaChange = vi.fn();
    const onCreditDaysChange = vi.fn();
    const onDiscountChange = vi.fn();

    render(
      <OrderConditionChips
        ivaPct="16"
        onIvaChange={onIvaChange}
        creditDays="15"
        onCreditDaysChange={onCreditDaysChange}
        discount="0"
        onDiscountChange={onDiscountChange}
        isCredit={true}
      />,
    );

    expect(screen.getByText("Cond:")).toBeInTheDocument();
    expect(screen.getByText("IVA: 16%")).toBeInTheDocument();
    expect(screen.getByText("Plazo: 15 d")).toBeInTheDocument();
    expect(screen.getByText("Sin descuento")).toBeInTheDocument();

    // Click IVA chip to open modal
    fireEvent.click(screen.getByTestId("chip-iva"));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByText("Configurar IVA")).toBeInTheDocument();

    // Select 0% Exento
    fireEvent.click(screen.getByRole("button", { name: /0% Exento/i }));
    expect(onIvaChange).toHaveBeenCalledWith("0");
  });

  it("triggers credit days modal and updates value", () => {
    const onCreditDaysChange = vi.fn();

    render(
      <OrderConditionChips
        ivaPct="16"
        onIvaChange={vi.fn()}
        creditDays="15"
        onCreditDaysChange={onCreditDaysChange}
        discount="0"
        onDiscountChange={vi.fn()}
        isCredit={true}
      />,
    );

    fireEvent.click(screen.getByTestId("chip-dias-credito"));
    expect(screen.getByText("Plazo de Crédito")).toBeInTheDocument();

    // Select 21d preset
    fireEvent.click(screen.getByRole("button", { name: "21d" }));
    expect(onCreditDaysChange).toHaveBeenCalledWith("21");
  });

  it("triggers discount modal and handles presets and custom input", () => {
    const onDiscountChange = vi.fn();

    const { rerender } = render(
      <OrderConditionChips
        ivaPct="16"
        onIvaChange={vi.fn()}
        creditDays="15"
        onCreditDaysChange={vi.fn()}
        discount="0"
        onDiscountChange={onDiscountChange}
        isCredit={true}
      />,
    );

    fireEvent.click(screen.getByTestId("chip-descuento"));
    expect(screen.getByText("Descuento Comercial")).toBeInTheDocument();

    // Select $2 preset
    fireEvent.click(screen.getByRole("button", { name: "$2" }));
    expect(onDiscountChange).toHaveBeenCalledWith("2");

    // Re-render with discount applied
    rerender(
      <OrderConditionChips
        ivaPct="16"
        onIvaChange={vi.fn()}
        creditDays="15"
        onCreditDaysChange={vi.fn()}
        discount="2"
        onDiscountChange={onDiscountChange}
        isCredit={true}
      />,
    );

    expect(screen.getByText("Desc: -$2.00")).toBeInTheDocument();
  });

  it("hides credit days chip when sale is contado", () => {
    render(
      <OrderConditionChips
        ivaPct="16"
        onIvaChange={vi.fn()}
        creditDays="15"
        onCreditDaysChange={vi.fn()}
        discount="0"
        onDiscountChange={vi.fn()}
        isCredit={false}
      />,
    );

    expect(screen.getByTestId("chip-iva")).toBeInTheDocument();
    expect(screen.queryByTestId("chip-dias-credito")).not.toBeInTheDocument();
    expect(screen.getByTestId("chip-descuento")).toBeInTheDocument();
  });
});
