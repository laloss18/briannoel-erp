import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CategoriesManagerModal } from "@/components/cashflow/categories-manager-modal";
import type { CashCategory } from "@/types";

const mockCategories: CashCategory[] = [
  {
    id: "combustible",
    nombre: "Combustible",
    tipo: "egreso",
    es_sistema: true,
    activo: true,
    created_at: "2026-01-01T00:00:00Z",
  },
  {
    id: "cobro_pedido",
    nombre: "Cobro de Pedido",
    tipo: "ingreso",
    es_sistema: true,
    activo: true,
    created_at: "2026-01-01T00:00:00Z",
  },
];

describe("CategoriesManagerModal", () => {
  it("renders category list and allows creating a new category", async () => {
    const createSpy = vi.fn().mockResolvedValue(undefined);
    const updateSpy = vi.fn().mockResolvedValue(undefined);

    render(
      <CategoriesManagerModal
        open={true}
        onClose={vi.fn()}
        categories={mockCategories}
        onCreateCategory={createSpy}
        onUpdateCategory={updateSpy}
      />,
    );

    expect(screen.getByText("Categorías de Tesorería")).toBeInTheDocument();
    expect(screen.getByText("Combustible")).toBeInTheDocument();
    expect(screen.getByText("Cobro de Pedido")).toBeInTheDocument();

    const input = screen.getByPlaceholderText(/Peajes, Alquiler/i);
    fireEvent.change(input, { target: { value: "Peajes Nacionales" } });

    const saveBtn = screen.getByRole("button", { name: /guardar/i });
    fireEvent.click(saveBtn);

    expect(createSpy).toHaveBeenCalledWith({
      nombre: "Peajes Nacionales",
      tipo: "egreso",
    });
  });
});
