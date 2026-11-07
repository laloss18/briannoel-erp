import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Button } from "@/components/ui/button";

describe("Button component", () => {
  it("renders with minimum touch target height for mobile ergonomics", () => {
    render(<Button>Guardar pedido</Button>);
    const button = screen.getByRole("button", { name: /guardar pedido/i });
    expect(button.className).toContain("min-h-");
    expect(button.className).toContain("rounded-");
  });

  it("supports fullWidth prop for mobile-friendly bottom actions", () => {
    render(<Button fullWidth>Confirmar entrega</Button>);
    const button = screen.getByRole("button", { name: /confirmar entrega/i });
    expect(button.className).toContain("w-full");
  });

  it("supports touch-target minimum of at least 44px on md size", () => {
    render(<Button size="md">Acción principal</Button>);
    const button = screen.getByRole("button", { name: /acción principal/i });
    expect(button.className).toMatch(/min-h-\[4[4-8]px\]/);
  });
});
