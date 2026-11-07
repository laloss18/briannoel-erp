import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CardMenu, type CardAction } from "@/components/ui/action-menu";

describe("CardMenu", () => {
  const actions: CardAction[] = [
    {
      key: "editar",
      label: "Editar",
      onSelect: vi.fn(),
    },
    {
      key: "eliminar",
      label: "Eliminar",
      tone: "danger",
      onSelect: vi.fn(),
    },
  ];

  it("renders trigger button and hides menu initially", () => {
    render(<CardMenu items={actions} />);
    const trigger = screen.getByRole("button", { name: /más opciones/i });
    expect(trigger).toBeInTheDocument();
    expect(screen.queryByText("Editar")).not.toBeInTheDocument();
  });

  it("opens menu anchored at top right and executes onSelect when clicking an action", () => {
    const onEdit = vi.fn();
    const items: CardAction[] = [
      { key: "editar", label: "Editar cliente", onSelect: onEdit },
    ];

    render(<CardMenu items={items} />);
    const trigger = screen.getByRole("button", { name: /más opciones/i });
    fireEvent.click(trigger);

    const editOption = screen.getByRole("button", { name: /editar cliente/i });
    expect(editOption).toBeInTheDocument();

    fireEvent.click(editOption);
    expect(onEdit).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("button", { name: /editar cliente/i })).not.toBeInTheDocument();
  });

  it("closes when clicking outside the menu", () => {
    render(
      <div>
        <span data-testid="outside">Exterior</span>
        <CardMenu items={actions} />
      </div>,
    );

    const trigger = screen.getByRole("button", { name: /más opciones/i });
    fireEvent.click(trigger);
    expect(screen.getByText("Editar")).toBeInTheDocument();

    fireEvent.pointerDown(screen.getByTestId("outside"));
    expect(screen.queryByText("Editar")).not.toBeInTheDocument();
  });

  it("closes when pressing Escape key", () => {
    render(<CardMenu items={actions} />);
    const trigger = screen.getByRole("button", { name: /más opciones/i });
    fireEvent.click(trigger);
    expect(screen.getByText("Editar")).toBeInTheDocument();

    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByText("Editar")).not.toBeInTheDocument();
  });

  it("renders menu options vertically centered without separator lines", () => {
    const items: CardAction[] = [
      { key: "editar", label: "Editar", onSelect: vi.fn() },
      { key: "eliminar", label: "Eliminar", tone: "danger", separator: true, onSelect: vi.fn() },
    ];
    render(<CardMenu items={items} />);
    const trigger = screen.getByRole("button", { name: /más opciones/i });
    fireEvent.click(trigger);

    const editBtn = screen.getByRole("button", { name: /editar/i });
    expect(editBtn.className).toContain("items-center");

    const separator = document.querySelector("hr");
    expect(separator).toBeNull();
  });
});
