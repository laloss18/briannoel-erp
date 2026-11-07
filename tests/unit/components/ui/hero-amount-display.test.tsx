import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { HeroAmountDisplay } from "@/components/ui/hero-amount-display";

describe("HeroAmountDisplay Component", () => {
  it("renders currency symbol and string amount", () => {
    render(
      <HeroAmountDisplay
        currencySymbol="Bs"
        amount="1.250,50"
      />,
    );

    expect(screen.getByText("Bs")).toBeInTheDocument();
    expect(screen.getByText("1.250,50")).toBeInTheDocument();
  });

  it("formats numerical amount according to Venezuelan locale", () => {
    render(
      <HeroAmountDisplay
        currencySymbol="$"
        amount={1250.5}
      />,
    );

    expect(screen.getByText("$")).toBeInTheDocument();
    expect(screen.getByText("1.250,50")).toBeInTheDocument();
  });

  it("renders subtitle and badge when provided", () => {
    render(
      <HeroAmountDisplay
        currencySymbol="$"
        amount="45,00"
        subtitle="≈ Bs 2.025,00 · Tasa: Bs 45,00"
        badge={<span data-testid="test-badge">Egreso</span>}
      />,
    );

    expect(screen.getByText("≈ Bs 2.025,00 · Tasa: Bs 45,00")).toBeInTheDocument();
    expect(screen.getByTestId("test-badge")).toBeInTheDocument();
  });
});
