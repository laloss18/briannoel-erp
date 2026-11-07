import { render, screen, fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Modal } from "@/components/ui/modal";

describe("Modal component", () => {
  it("renders title and content when open", () => {
    render(
      <Modal open={true} titulo="Filtros avanzados" onClose={vi.fn()}>
        <p>Contenido de prueba</p>
      </Modal>,
    );
    expect(screen.getByText("Filtros avanzados")).toBeInTheDocument();
    expect(screen.getByText("Contenido de prueba")).toBeInTheDocument();
  });

  it("calls onClose when close button is clicked", () => {
    const handleClose = vi.fn();
    render(
      <Modal open={true} titulo="Filtros" onClose={handleClose}>
        <p>Test</p>
      </Modal>,
    );
    const closeBtn = screen.getByLabelText(/cerrar/i);
    fireEvent.click(closeBtn);
    expect(handleClose).toHaveBeenCalledOnce();
  });
});
