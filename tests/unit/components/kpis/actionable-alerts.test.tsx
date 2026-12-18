import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ActionableAlerts, type KpiActionAlert } from "@/components/kpis/actionable-alerts";

const ALERT: KpiActionAlert = {
  id: "a1",
  titulo: "5 pedidos vencidos sin cobrar",
  detalle: "La cartera vencida del período requiere atención.",
  tone: "danger",
  href: "/pedidos?deuda=vencido",
  accion: "Ver pedidos vencidos",
};

describe("ActionableAlerts", () => {
  it("displays empty state when there are no alerts", () => {
    render(<ActionableAlerts alertas={[]} />);
    expect(
      screen.getByText("Todo al día. No hay alertas activas para este período."),
    ).toBeInTheDocument();
  });

  it("displays alert with its actionable link", () => {
    render(<ActionableAlerts alertas={[ALERT]} />);
    expect(screen.getByText("5 pedidos vencidos sin cobrar")).toBeInTheDocument();
    const link = screen.getByRole("link", { name: "Ver pedidos vencidos" });
    expect(link).toHaveAttribute("href", "/pedidos?deuda=vencido");
  });

  it("omits link when alert has no action", () => {
    render(<ActionableAlerts alertas={[{ ...ALERT, href: undefined, accion: undefined }]} />);
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(screen.getByText("5 pedidos vencidos sin cobrar")).toBeInTheDocument();
  });
});
