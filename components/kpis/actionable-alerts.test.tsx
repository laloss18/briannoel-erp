import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ActionableAlerts, type KpiActionAlert } from "@/components/kpis/actionable-alerts";

const ALERTA: KpiActionAlert = {
  id: "a1",
  titulo: "5 pedidos vencidos sin cobrar",
  detalle: "La cartera vencida del período requiere atención.",
  tone: "danger",
  href: "/pedidos?deuda=vencido",
  accion: "Ver pedidos vencidos",
};

describe("ActionableAlerts", () => {
  it("muestra el estado vacío cuando no hay alertas", () => {
    render(<ActionableAlerts alertas={[]} />);
    expect(
      screen.getByText("Todo en orden. No hay alertas para este período."),
    ).toBeInTheDocument();
  });

  it("muestra la alerta con su enlace accionable", () => {
    render(<ActionableAlerts alertas={[ALERTA]} />);
    expect(screen.getByText("5 pedidos vencidos sin cobrar")).toBeInTheDocument();
    const link = screen.getByRole("link", { name: "Ver pedidos vencidos" });
    expect(link).toHaveAttribute("href", "/pedidos?deuda=vencido");
  });

  it("omite el enlace cuando la alerta no trae acción", () => {
    render(<ActionableAlerts alertas={[{ ...ALERTA, href: undefined, accion: undefined }]} />);
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(screen.getByText("5 pedidos vencidos sin cobrar")).toBeInTheDocument();
  });
});
