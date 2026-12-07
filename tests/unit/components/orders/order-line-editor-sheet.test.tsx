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
  it("edits unit price via keypad, quantity via stepper, selects product from searchable list, and saves", () => {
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

    // Open searchable alphabetical product popover
    fireEvent.click(screen.getByText("Producto").closest("div")!);
    expect(screen.getByRole("listbox", { name: "Lista de productos" })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Buscar producto"), { target: { value: "Chocolate" } });
    fireEvent.click(screen.getByRole("option", { name: /Chocolate/i }));

    // Verify unit price chip has no duplicated "$"
    const priceChip = screen.getByRole("button", { name: /c\/u/i });
    expect(priceChip).toHaveTextContent("$2.50 c/u");
    expect(priceChip.textContent).not.toContain("$ $");

    // Enter unit price 3.5 via keypad (replaces base price)
    fireEvent.click(screen.getByRole("button", { name: "3" }));
    fireEvent.click(screen.getByRole("button", { name: "Coma decimal" }));
    fireEvent.click(screen.getByRole("button", { name: "5" }));

    // Open quantity popover from chip, increment quantity to 2, and close popover
    fireEvent.click(screen.getByRole("button", { name: /1 unidad/i }));
    expect(screen.getByRole("dialog", { name: "Modificar cantidad de unidades" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Aumentar cantidad de unidades/i }));
    fireEvent.click(screen.getByRole("button", { name: "Cerrar selector de cantidad" }));

    // Highlighted hero amount equals unit price × quantity ($7.00)
    expect(screen.getByRole("button", { name: /Total del renglón: \$7\.00/i })).toBeInTheDocument();

    // Confirm
    fireEvent.click(screen.getByRole("button", { name: "Agregar" }));

    expect(onSave).toHaveBeenCalledWith({
      productoId: "prod-2",
      cantidad: "2",
      precioUnitario: "3.5",
    });
  });

  it("locks price editing for promotor role and edits quantity with keypad", () => {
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

    expect(screen.queryByRole("button", { name: /Editar precio/i })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Eliminar producto" })).toBeInTheDocument();

    // Typing on keypad edits quantity directly for promotor
    fireEvent.click(screen.getByRole("button", { name: "5" }));
    fireEvent.click(screen.getByRole("button", { name: "Listo" }));

    expect(onSave).toHaveBeenCalledWith({
      productoId: "prod-1",
      cantidad: "5",
      precioUnitario: "2",
    });
  });

  it("supports up to 4 decimals, resets price to catalog default via X button, and switches keypad on quantity chip click", () => {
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

    // Click quantity chip -> immediately activates keypad for quantity and opens popover
    fireEvent.click(screen.getByRole("button", { name: /1 unidad/i }));
    fireEvent.click(screen.getByRole("button", { name: "4" }));

    fireEvent.click(screen.getByRole("button", { name: "Agregar" }));
    expect(onSave).toHaveBeenCalledWith({
      productoId: "prod-2",
      cantidad: "4",
      precioUnitario: "1.2345",
    });
  });
});
