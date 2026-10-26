import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ContactActions } from "./contact-actions";

describe("ContactActions", () => {
  it("no renderiza nada sin teléfono ni coordenadas", () => {
    const { container } = render(<ContactActions nombre="Bodega X" />);
    expect(container).toBeEmptyDOMElement();
  });

  it("con solo teléfono muestra Llamar y WhatsApp, sin Mapa", () => {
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

  it("acepta coordenadas 0,0 y muestra Mapa", () => {
    render(<ContactActions nombre="Bodega X" latitud={0} longitud={0} />);
    expect(screen.getByRole("link", { name: "Ver mapa de Bodega X" })).toHaveAttribute(
      "href",
      "https://www.google.com/maps?q=0,0",
    );
    expect(screen.queryByRole("link", { name: /llamar/i })).not.toBeInTheDocument();
  });

  it("WhatsApp y Mapa abren en pestaña nueva de forma segura", () => {
    render(<ContactActions nombre="X" telefono="04122003719" latitud={1} longitud={2} />);
    for (const nombre of ["WhatsApp a X", "Ver mapa de X"]) {
      const enlace = screen.getByRole("link", { name: nombre });
      expect(enlace).toHaveAttribute("target", "_blank");
      expect(enlace).toHaveAttribute("rel", expect.stringContaining("noopener"));
    }
  });

  it("cada acción tiene altura táctil mínima de 44px (min-h-11)", () => {
    render(<ContactActions nombre="X" telefono="04122003719" latitud={1} longitud={2} />);
    for (const enlace of screen.getAllByRole("link")) {
      expect(enlace.className).toContain("min-h-11");
    }
  });
});
