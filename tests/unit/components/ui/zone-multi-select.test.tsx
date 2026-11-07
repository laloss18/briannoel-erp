import { render, screen, fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ZoneMultiSelect } from "@/components/ui/zone-multi-select";
import type { Zone } from "@/types";

const mockZones: Zone[] = [
  { id: "z1", nombre: "Petare", municipio_id: "m1", descripcion: null, created_at: "", updated_at: "" },
  { id: "z2", nombre: "Altamira", municipio_id: "m1", descripcion: null, created_at: "", updated_at: "" },
  { id: "z3", nombre: "Catia", municipio_id: "m2", descripcion: null, created_at: "", updated_at: "" },
  { id: "z4", nombre: "Baruta", municipio_id: "m3", descripcion: null, created_at: "", updated_at: "" },
];

describe("ZoneMultiSelect", () => {
  it("renders zones sorted alphabetically A-Z", () => {
    const onChange = vi.fn();
    render(<ZoneMultiSelect zonas={mockZones} selectedIds={[]} onChange={onChange} />);

    const buttons = screen.getAllByRole("button").filter((b) =>
      ["Altamira", "Baruta", "Catia", "Petare"].includes(b.textContent || ""),
    );

    expect(buttons[0]).toHaveTextContent("Altamira");
    expect(buttons[1]).toHaveTextContent("Baruta");
    expect(buttons[2]).toHaveTextContent("Catia");
    expect(buttons[3]).toHaveTextContent("Petare");
  });

  it("filters zones in real-time as user types", () => {
    const onChange = vi.fn();
    render(<ZoneMultiSelect zonas={mockZones} selectedIds={[]} onChange={onChange} />);

    const searchInput = screen.getByPlaceholderText("Buscar zona por nombre...");
    fireEvent.change(searchInput, { target: { value: "cat" } });

    expect(screen.getByText("Catia")).toBeInTheDocument();
    expect(screen.queryByText("Altamira")).not.toBeInTheDocument();
    expect(screen.queryByText("Petare")).not.toBeInTheDocument();
  });

  it("calls onChange when toggling a zone selection", () => {
    const onChange = vi.fn();
    render(<ZoneMultiSelect zonas={mockZones} selectedIds={["z1"]} onChange={onChange} />);

    const altamiraButton = screen.getByRole("button", { name: /Altamira/i });
    fireEvent.click(altamiraButton);

    expect(onChange).toHaveBeenCalledWith(["z1", "z2"]);
  });
});
