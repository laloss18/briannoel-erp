import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { BarChart, LineChart } from "./chart";

describe("BarChart", () => {
  it("renders vertical bars with aria-label and Y-axis scale lines", () => {
    const data = [
      { label: "Zona A", value: 100 },
      { label: "Zona B", value: 200 },
    ];
    render(
      <BarChart
        data={data}
        ariaLabel="Ventas por zona"
        formatValor={(v) => `$${v}`}
      />,
    );

    const chart = screen.getByRole("img", { name: "Ventas por zona" });
    expect(chart).toBeInTheDocument();
    // Verify scale ticks render
    expect(screen.getByText("$200")).toBeInTheDocument();
    expect(screen.getByText("$100")).toBeInTheDocument();
    expect(screen.getByText("$0")).toBeInTheDocument();
  });
});

describe("LineChart", () => {
  it("renders line chart with Y-axis scale lines and legend", () => {
    render(
      <LineChart
        labels={["Lun", "Mar", "Mie"]}
        series={[{ label: "Cobranza", color: "success", values: [50, 150, 300] }]}
        ariaLabel="Evolución de cobranza"
        formatValor={(v) => `$${v}`}
      />,
    );

    const chart = screen.getByRole("img", { name: "Evolución de cobranza" });
    expect(chart).toBeInTheDocument();
    expect(screen.getByText("Cobranza")).toBeInTheDocument();
    expect(screen.getByText("$300")).toBeInTheDocument();
    expect(screen.getByText("$150")).toBeInTheDocument();
    expect(screen.getByText("$0")).toBeInTheDocument();
  });
});
