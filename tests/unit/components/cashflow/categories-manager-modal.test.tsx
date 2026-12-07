import { fireEvent, render, screen, waitFor } from "@testing-library/react";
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
  {
    id: "pago_proveedor",
    nombre: "Pago de Deuda",
    tipo: "egreso",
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
    expect(screen.getByText("Pago de Deuda")).toBeInTheDocument();

    // Abrir panel de creación
    const openNewBtn = screen.getByRole("button", { name: /nueva categoría/i });
    fireEvent.click(openNewBtn);

    const input = screen.getByPlaceholderText(/Peajes, Alquiler/i);
    fireEvent.change(input, { target: { value: "Peajes Nacionales" } });

    const saveBtn = screen.getByRole("button", { name: /^guardar$/i });
    fireEvent.click(saveBtn);

    expect(createSpy).toHaveBeenCalledWith({
      nombre: "Peajes Nacionales",
      tipo: "egreso",
    });
  });

  it("filters categories using search input and filter tabs", () => {
    render(
      <CategoriesManagerModal
        open={true}
        onClose={vi.fn()}
        categories={mockCategories}
        onCreateCategory={vi.fn()}
        onUpdateCategory={vi.fn()}
      />,
    );

    // Buscar "Deuda"
    const searchInput = screen.getByPlaceholderText(/buscar categoría/i);
    fireEvent.change(searchInput, { target: { value: "deuda" } });

    expect(screen.getByText("Pago de Deuda")).toBeInTheDocument();
    expect(screen.queryByText("Combustible")).not.toBeInTheDocument();
    expect(screen.queryByText("Cobro de Pedido")).not.toBeInTheDocument();

    // Limpiar búsqueda
    fireEvent.click(screen.getByLabelText(/limpiar búsqueda/i));
    expect(screen.getByText("Combustible")).toBeInTheDocument();

    // Filtrar por Ingresos
    const ingresosTab = screen.getByRole("button", { name: /ingresos/i });
    fireEvent.click(ingresosTab);

    expect(screen.getByText("Cobro de Pedido")).toBeInTheDocument();
    expect(screen.queryByText("Combustible")).not.toBeInTheDocument();
    expect(screen.queryByText("Pago de Deuda")).not.toBeInTheDocument();
  });

  it("edits category name and deletes category cleanly without Sistema or Activa badges", async () => {
    const updateSpy = vi.fn().mockResolvedValue(undefined);

    render(
      <CategoriesManagerModal
        open={true}
        onClose={vi.fn()}
        categories={mockCategories}
        onCreateCategory={vi.fn()}
        onUpdateCategory={updateSpy}
      />,
    );

    expect(screen.queryByText("Sistema")).not.toBeInTheDocument();
    expect(screen.queryByText("Activa")).not.toBeInTheDocument();

    // Editar primera categoría
    const editBtn = screen.getByRole("button", { name: /editar combustible/i });
    fireEvent.click(editBtn);

    const editInput = screen.getByDisplayValue("Combustible");
    fireEvent.change(editInput, { target: { value: "Combustible y Gasolina" } });

    const checkBtn = screen.getByLabelText(/guardar nombre/i);
    fireEvent.click(checkBtn);

    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledWith("combustible", {
        nombre: "Combustible y Gasolina",
        activo: true,
      });
    });

    // Eliminar categoría
    const deleteBtn = screen.getByRole("button", { name: /eliminar combustible/i });
    fireEvent.click(deleteBtn);

    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledWith("combustible", {
        nombre: "Combustible",
        activo: false,
      });
    });
  });
});
