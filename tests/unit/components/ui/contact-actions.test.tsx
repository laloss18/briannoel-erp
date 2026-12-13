import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ContactActions } from "@/components/ui/contact-actions";

describe("ContactActions", () => {
  it("renders nothing without phone or coordinates", () => {
    const { container } = render(<ContactActions nombre="Bodega X" />);
    expect(container).toBeEmptyDOMElement();
  });

  it("with only phone displays Call and WhatsApp, without Map", () => {
    render(<ContactActions nombre="Bodega X" telefono="0412-2003719" />);
    expect(screen.getByRole("link", { name: "Llamar a Bodega X" })).toHaveAttribute(
      "href",
      "tel:+584122003719",
    );
    expect(screen.getByRole("link", { name: "WhatsApp a Bodega X" })).toHaveAttribute(
      "href",
      expect.stringMatching(/^https:\/\/wa\.me\/58/),
    );
    expect(screen.queryByRole("link", { name: /mapa/i })).not.toBeInTheDocument();
  });

  it("accepts 0,0 coordinates and displays Map", () => {
    render(<ContactActions nombre="Bodega X" latitud={0} longitud={0} />);
    expect(screen.getByRole("link", { name: "Ver mapa de Bodega X" })).toHaveAttribute(
      "href",
      "https://www.google.com/maps?q=0,0",
    );
    expect(screen.queryByRole("link", { name: /llamar/i })).not.toBeInTheDocument();
  });

  it("opens WhatsApp and Map in new tab securely", () => {
    render(<ContactActions nombre="X" telefono="04122003719" latitud={1} longitud={2} />);
    for (const label of ["WhatsApp a X", "Ver mapa de X"]) {
      const link = screen.getByRole("link", { name: label });
      expect(link).toHaveAttribute("target", "_blank");
      expect(link).toHaveAttribute("rel", expect.stringContaining("noopener"));
    }
  });

  it("enforces accessible touch target height (h-10 + extended hit area) on each action", () => {
    render(<ContactActions nombre="X" telefono="04122003719" latitud={1} longitud={2} />);
    for (const link of screen.getAllByRole("link")) {
      expect(link.className).toContain("h-10");
      expect(link.className).toContain("after:-inset-y-1");
    }
  });
});
