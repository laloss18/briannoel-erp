import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { SheetDrawer } from "@/components/ui/sheet-drawer";

describe("SheetDrawer", () => {
  it("renders when open and displays title, header extra, and content", () => {
    const handleClose = vi.fn();

    render(
      <SheetDrawer
        open={true}
        onClose={handleClose}
        title="Nuevo Movimiento"
        headerExtra={<span data-testid="extra-badge">Egreso</span>}
      >
        <p>Contenido del drawer</p>
      </SheetDrawer>,
    );

    expect(screen.getByText("Nuevo Movimiento")).toBeInTheDocument();
    expect(screen.getByTestId("extra-badge")).toBeInTheDocument();
    expect(screen.getByText("Contenido del drawer")).toBeInTheDocument();
  });

  it("does not render when open is false", () => {
    const { container } = render(
      <SheetDrawer open={false} onClose={vi.fn()}>
        <p>Contenido</p>
      </SheetDrawer>,
    );

    expect(container.firstChild).toBeNull();
  });

  it("calls onClose when clicking close button or pressing Escape", () => {
    const handleClose = vi.fn();

    render(
      <SheetDrawer open={true} onClose={handleClose} title="Test Sheet">
        <p>Contenido</p>
      </SheetDrawer>,
    );

    const closeBtn = screen.getByLabelText("Cerrar ventana");
    fireEvent.click(closeBtn);
    expect(handleClose).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(window, { key: "Escape" });
    expect(handleClose).toHaveBeenCalledTimes(2);
  });
});
