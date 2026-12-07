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

    const ivaRow = screen.getByTestId("chip-iva");
    expect(ivaRow.parentElement).toHaveClass("grid");
    expect(screen.queryByText("Cond:")).not.toBeInTheDocument();
    expect(screen.getByText("IVA")).toBeInTheDocument();
    expect(screen.getByText("16%")).toBeInTheDocument();
    expect(screen.getByText("Plazo")).toBeInTheDocument();
    expect(screen.getByText("15 d")).toBeInTheDocument();
    expect(screen.getByText("$0")).toBeInTheDocument();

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

    expect(screen.getByText("-$2.00")).toBeInTheDocument();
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

  it("opens searchable prize picker modal from the single prize chip and selects a specific prize", () => {
    const onSelectPrize = vi.fn();
    const mockPrizes = [
      {
        id: "pr-1",
        nombre: "Juego de ollas",
        categoria: "Hogar",
        sku: "PR-OLLAS",
        stock_actual: 10,
        costo_referencial_usd: 15,
        activo: true,
        version: 1,
        deleted_at: null,
        created_at: "2026-01-01T00:00:00Z",
        updated_at: "2026-01-01T00:00:00Z",
      },
      {
        id: "pr-2",
        nombre: "Plancha de cabello",
        categoria: "Cuidado personal",
        sku: "PR-PLANCHA",
        stock_actual: 5,
        costo_referencial_usd: 12,
        activo: true,
        version: 1,
        deleted_at: null,
        created_at: "2026-01-01T00:00:00Z",
        updated_at: "2026-01-01T00:00:00Z",
      },
    ];

    render(
      <OrderConditionChips
        ivaPct="16"
        onIvaChange={vi.fn()}
        creditDays="15"
        onCreditDaysChange={vi.fn()}
        discount="0"
        onDiscountChange={vi.fn()}
        isCredit={true}
        conPremio={false}
        prizes={mockPrizes}
        onSelectPrize={onSelectPrize}
      />,
    );

    fireEvent.click(screen.getByTestId("chip-con-premio"));
    expect(screen.getByText("Premio del pedido")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Buscar premio"), { target: { value: "ollas" } });
    expect(screen.getByText("Juego de ollas")).toBeInTheDocument();
    expect(screen.queryByText("Plancha de cabello")).not.toBeInTheDocument();

    fireEvent.click(screen.getByText("Juego de ollas"));
    expect(onSelectPrize).toHaveBeenCalledWith({ id: "pr-1", nombre: "Juego de ollas" });
  });
});
