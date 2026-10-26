import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ProfileMultiSelect } from "./profile-multi-select";
import type { Profile } from "@/types";

const mockProfiles: Profile[] = [
  { id: "p-3", role: "promotor", name: "Zulimar Gómez", phone: "123", email: "z@b.com", created_at: "", updated_at: "" },
  { id: "p-1", role: "promotor", name: "Ana López", phone: "456", email: "a@b.com", created_at: "", updated_at: "" },
  { id: "p-2", role: "promotor", name: "Carlos Mendoza", phone: "789", email: "c@b.com", created_at: "", updated_at: "" },
];

describe("ProfileMultiSelect", () => {
  it("ordena los perfiles alfabéticamente A-Z", () => {
    render(
      <ProfileMultiSelect
        label="Promotores"
        profiles={mockProfiles}
        selectedIds={[]}
        onChange={() => {}}
      />
    );

    const buttons = screen.getAllByRole("button").filter((b) => !b.getAttribute("aria-label")?.includes("Limpiar"));
    expect(buttons[0]).toHaveTextContent("Ana López");
    expect(buttons[1]).toHaveTextContent("Carlos Mendoza");
    expect(buttons[2]).toHaveTextContent("Zulimar Gómez");
  });

  it("filtra por escritura mostrando solo coincidencias", () => {
    render(
      <ProfileMultiSelect
        label="Promotores"
        profiles={mockProfiles}
        selectedIds={[]}
        onChange={() => {}}
      />
    );

    const input = screen.getByPlaceholderText(/buscar promotores/i);
    fireEvent.change(input, { target: { value: "Zulimar" } });

    expect(screen.getByText("Zulimar Gómez")).toBeInTheDocument();
    expect(screen.queryByText("Ana López")).not.toBeInTheDocument();
    expect(screen.queryByText("Carlos Mendoza")).not.toBeInTheDocument();
  });

  it("permite seleccionar y deseleccionar perfiles", () => {
    const onChange = vi.fn();
    render(
      <ProfileMultiSelect
        label="Promotores"
        profiles={mockProfiles}
        selectedIds={["p-1"]}
        onChange={onChange}
      />
    );

    // Clic en Carlos Mendoza para agregar
    fireEvent.click(screen.getByText("Carlos Mendoza"));
    expect(onChange).toHaveBeenCalledWith(["p-1", "p-2"]);

    // Clic en Ana López para quitar
    fireEvent.click(screen.getByText("Ana López"));
    expect(onChange).toHaveBeenCalledWith([]);
  });
});
