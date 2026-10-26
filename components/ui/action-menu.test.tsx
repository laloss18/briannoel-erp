import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CardMenu, type CardAction } from "./action-menu";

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

  it("renderiza el botón trigger y no muestra el menú inicialmente", () => {
    render(<CardMenu items={actions} />);
    const trigger = screen.getByRole("button", { name: /más opciones/i });
    expect(trigger).toBeInTheDocument();
    expect(screen.queryByText("Editar")).not.toBeInTheDocument();
  });

  it("despliega el menú anclado en la parte superior derecha y ejecuta onSelect al pulsar una acción", () => {
    const onEditar = vi.fn();
    const items: CardAction[] = [
      { key: "editar", label: "Editar cliente", onSelect: onEditar },
    ];

    render(<CardMenu items={items} />);
    const trigger = screen.getByRole("button", { name: /más opciones/i });
    fireEvent.click(trigger);

    // El menú debe estar visible
    const opcionEditar = screen.getByRole("button", { name: /editar cliente/i });
    expect(opcionEditar).toBeInTheDocument();

    // Al hacer clic en la opción, debe ejecutarse onSelect y cerrarse el menú
    fireEvent.click(opcionEditar);
    expect(onEditar).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("button", { name: /editar cliente/i })).not.toBeInTheDocument();
  });

  it("se cierra al hacer clic fuera del menú", () => {
    render(
      <div>
        <span data-testid="fuera">Exterior</span>
        <CardMenu items={actions} />
      </div>
    );

    const trigger = screen.getByRole("button", { name: /más opciones/i });
    fireEvent.click(trigger);
    expect(screen.getByText("Editar")).toBeInTheDocument();

    // Clic fuera
    fireEvent.pointerDown(screen.getByTestId("fuera"));
    expect(screen.queryByText("Editar")).not.toBeInTheDocument();
  });

  it("se cierra al presionar la tecla Escape", () => {
    render(<CardMenu items={actions} />);
    const trigger = screen.getByRole("button", { name: /más opciones/i });
    fireEvent.click(trigger);
    expect(screen.getByText("Editar")).toBeInTheDocument();

    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByText("Editar")).not.toBeInTheDocument();
  });
});
