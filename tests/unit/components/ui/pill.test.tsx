import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { Wallet } from "lucide-react";
import { Pill } from "@/components/ui/pill";

describe("Pill Component", () => {
  it("renders label, icon, and chevron by default", () => {
    render(
      <Pill
        icon={<Wallet data-testid="wallet-icon" />}
        label="Caja Principal"
        aria-label="Seleccionar cuenta"
      />,
    );

    expect(screen.getByRole("button", { name: /seleccionar cuenta/i })).toBeInTheDocument();
    expect(screen.getByText("Caja Principal")).toBeInTheDocument();
    expect(screen.getByTestId("wallet-icon")).toBeInTheDocument();
  });

  it("handles clicks and triggers onClick callback", () => {
    const handleClick = vi.fn();

    render(
      <Pill
        label="Selecciona una cuenta"
        onClick={handleClick}
      />,
    );

    const button = screen.getByRole("button", { name: /selecciona una cuenta/i });
    fireEvent.click(button);

    expect(handleClick).toHaveBeenCalledTimes(1);
  });

  it("renders sublabel badge when provided", () => {
    render(
      <Pill
        label="Dólares Efectivo"
        sublabel="$1.450,00"
      />,
    );

    expect(screen.getByText("Dólares Efectivo")).toBeInTheDocument();
    expect(screen.getByText("$1.450,00")).toBeInTheDocument();
  });

  it("respects disabled state", () => {
    const handleClick = vi.fn();

    render(
      <Pill
        label="Cuenta Inactiva"
        disabled
        onClick={handleClick}
      />,
    );

    const button = screen.getByRole("button", { name: /cuenta inactiva/i });
    expect(button).toBeDisabled();

    fireEvent.click(button);
    expect(handleClick).not.toHaveBeenCalled();
  });
});
