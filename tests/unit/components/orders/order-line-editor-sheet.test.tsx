import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { OrderLineEditorSheet } from "@/components/orders/order-line-editor-sheet";
import type { Product } from "@/types";

const mockProducts: Product[] = [
  {
    id: "prod-1",
    sku: "GTO-090",
    nombre: "Galletas Trigo de Oro 90g",
    precio_base_credito: 2,
    precio_base_contado: 1.75,
    activo: true,
    version: 1,
    deleted_at: null,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  },
  {
    id: "prod-2",
    sku: "GTO-CHOC-090",
    nombre: "Galletas Trigo de Oro Chocolate 90g",
    precio_base_credito: 2.5,
    precio_base_contado: 2.25,
    activo: true,
    version: 1,
    deleted_at: null,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  },
];

describe("OrderLineEditorSheet", () => {
  it("defaults keypad to quantity, disables decimal key in quantity mode, and allows switching to unit price", () => {
    const onSave = vi.fn();
    render(
      <OrderLineEditorSheet
        open={true}
        mode="add"
        products={mockProducts}
        saleType="credito"
        canEditPrice={true}
        canDelete={false}
        onSave={onSave}
        onClose={vi.fn()}
      />,
    );

    expect(screen.getByRole("heading", { name: "Agregar producto" })).toBeInTheDocument();
    expect(screen.getByTestId("hero-quantity-value")).toHaveTextContent("1");
    expect(screen.getByRole("button", { name: "Coma decimal" })).toBeDisabled();

    // Open searchable alphabetical product popover
    fireEvent.click(screen.getByRole("button", { name: /Producto/i }));
    expect(screen.getByRole("listbox", { name: "Lista de productos" })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Buscar producto"), { target: { value: "Chocolate" } });
    fireEvent.click(screen.getByRole("option", { name: /Chocolate/i }));

    // Verify unit price chip displays catalog price
    const priceChip = screen.getByRole("button", { name: /c\/u/i });
    expect(priceChip).toHaveTextContent("$2.50 c/u");
    expect(priceChip.textContent).not.toContain("$ $");

    // Typing on keypad edits quantity directly by default
    fireEvent.click(screen.getByRole("button", { name: "1" }));
    fireEvent.click(screen.getByRole("button", { name: "2" }));
    expect(screen.getByTestId("hero-quantity-value")).toHaveTextContent("12");
    expect(screen.getByTestId("line-editor-total")).toHaveTextContent("$30.00");

    // Stepper + button increments to 13
    fireEvent.click(screen.getByRole("button", { name: "Aumentar cantidad" }));
    expect(screen.getByTestId("hero-quantity-value")).toHaveTextContent("13");

    // Switch to unit price mode via chip -> enables decimal key and updates price to 3.5
    fireEvent.click(priceChip);
    expect(screen.getByRole("button", { name: "Coma decimal" })).not.toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "3" }));
    fireEvent.click(screen.getByRole("button", { name: "Coma decimal" }));
    fireEvent.click(screen.getByRole("button", { name: "5" }));
    expect(screen.getByTestId("hero-price-value")).toHaveTextContent("$3.50");

    // Confirm
    fireEvent.click(screen.getByRole("button", { name: "Agregar" }));

    expect(onSave).toHaveBeenCalledWith({
      productoId: "prod-2",
      cantidad: "13",
      precioUnitario: "3.5",
    });
  });

  it("locks price editing for promotor role and edits quantity with keypad or presets", () => {
    const onSave = vi.fn();
    render(
      <OrderLineEditorSheet
        open={true}
        mode="edit"
        products={mockProducts}
        saleType="credito"
        canEditPrice={false}
        canDelete={true}
        initialLine={{
          id: "r-1",
          productoId: "prod-1",
          cantidad: "1",
          precioUnitario: "2",
        }}
        onSave={onSave}
        onDelete={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    expect(screen.queryByRole("button", { name: /c\/u/i })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Eliminar producto" })).toBeInTheDocument();

    // Select quick preset 20
    fireEvent.click(screen.getByRole("button", { name: "20 unidades" }));
    expect(screen.getByTestId("hero-quantity-value")).toHaveTextContent("20");
    fireEvent.click(screen.getByRole("button", { name: "Listo" }));

    expect(onSave).toHaveBeenCalledWith({
      productoId: "prod-1",
      cantidad: "20",
      precioUnitario: "2",
    });
  });

  it("supports up to 4 decimals on unit price, resets price to catalog default via X button, and returns to quantity via preset", () => {
    const onSave = vi.fn();
    render(
      <OrderLineEditorSheet
        open={true}
        mode="add"
        products={mockProducts}
        saleType="credito"
        canEditPrice={true}
        canDelete={false}
        initialLine={{
          id: "r-1",
          productoId: "prod-2",
          cantidad: "1",
          precioUnitario: "2.5",
        }}
        onSave={onSave}
        onClose={vi.fn()}
      />,
    );

    // No reset button initially since price equals catalog default ($2.50)
    expect(screen.queryByRole("button", { name: "Restaurar precio del catálogo" })).not.toBeInTheDocument();

    // Tap price chip to enter price editing mode
    fireEvent.click(screen.getByRole("button", { name: /\$2\.50 c\/u/i }));

    // Type 1.2345 (5th decimal 9 is ignored)
    fireEvent.click(screen.getByRole("button", { name: "1" }));
    fireEvent.click(screen.getByRole("button", { name: "Coma decimal" }));
    fireEvent.click(screen.getByRole("button", { name: "2" }));
    fireEvent.click(screen.getByRole("button", { name: "3" }));
    fireEvent.click(screen.getByRole("button", { name: "4" }));
    fireEvent.click(screen.getByRole("button", { name: "5" }));
    fireEvent.click(screen.getByRole("button", { name: "9" }));

    expect(screen.getByRole("button", { name: /\$1\.2345 c\/u/i })).toBeInTheDocument();
    const resetBtn = screen.getByRole("button", { name: "Restaurar precio del catálogo" });
    expect(resetBtn).toBeInTheDocument();

    // Reset to catalog default ($2.50), then re-type 1.2345
    fireEvent.click(resetBtn);
    expect(screen.getByRole("button", { name: /\$2\.50 c\/u/i })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Restaurar precio del catálogo" })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "1" }));
    fireEvent.click(screen.getByRole("button", { name: "Coma decimal" }));
    fireEvent.click(screen.getByRole("button", { name: "2" }));
    fireEvent.click(screen.getByRole("button", { name: "3" }));
    fireEvent.click(screen.getByRole("button", { name: "4" }));
    fireEvent.click(screen.getByRole("button", { name: "5" }));

    // Tap quick preset 10 -> switches back to quantity mode and sets quantity to 10
    fireEvent.click(screen.getByRole("button", { name: "10 unidades" }));
    expect(screen.getByTestId("hero-quantity-value")).toHaveTextContent("10");

    fireEvent.click(screen.getByRole("button", { name: "Agregar" }));
    expect(onSave).toHaveBeenCalledWith({
      productoId: "prod-2",
      cantidad: "10",
      precioUnitario: "1.2345",
    });
  });
});
