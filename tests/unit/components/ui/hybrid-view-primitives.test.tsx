import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { DataLedgerTable } from "@/components/ui/data-ledger-table";
import { ViewModeToggle } from "@/components/ui/view-mode-toggle";

describe("Hybrid View Primitives (ViewModeToggle & DataLedgerTable)", () => {
  it("toggles between cards and table mode", () => {
    const onChange = vi.fn();
    render(<ViewModeToggle value="cards" onChange={onChange} />);

    const cardsBtn = screen.getByRole("button", { name: /vista en tarjetas/i });
    const tableBtn = screen.getByRole("button", { name: /vista en tabla/i });

    expect(cardsBtn).toHaveAttribute("aria-pressed", "true");
    expect(tableBtn).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(tableBtn);
    expect(onChange).toHaveBeenCalledWith("table");
  });

  it("renders DataLedgerTable rows and invokes onRowClick", () => {
    const onRowClick = vi.fn();
    const rows = [
      { id: "r1", client: "Abasto El Sol", total: "$ 120,00" },
      { id: "r2", client: "Bodega La Paz", total: "$ 85,00" },
    ];

    render(
      <DataLedgerTable
        ariaLabel="Tabla de prueba"
        rows={rows}
        getRowKey={(r) => r.id}
        onRowClick={onRowClick}
        columns={[
          { key: "client", header: "Cliente", render: (r) => r.client },
          { key: "total", header: "Total", align: "right", render: (r) => r.total },
        ]}
      />,
    );

    expect(screen.getByRole("table", { name: /tabla de prueba/i })).toBeInTheDocument();
    expect(screen.getByText("Abasto El Sol")).toBeInTheDocument();
    expect(screen.getByText("$ 120,00")).toBeInTheDocument();

    fireEvent.click(screen.getByText("Abasto El Sol"));
    expect(onRowClick).toHaveBeenCalledWith(rows[0]);
  });
});
