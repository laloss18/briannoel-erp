import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import HomePage from "./page";

vi.mock("@/lib/session/session-provider", () => ({
  useSession: () => ({
    user: { id: "u-1", name: "Carlos Promotor", role: "promotor" },
    ready: true,
  }),
}));

vi.mock("@/lib/data", () => ({
  getDataProvider: () => ({
    listClientes: async () => [],
    listPedidos: async () => [],
    listCobros: async () => [],
    listVisitas: async () => [],
  }),
}));

describe("HomePage", () => {
  it("renders greeting, quick action buttons and jornada inbox for promotor", async () => {
    render(<HomePage />);
    expect(screen.getByText(/hola, carlos/i)).toBeInTheDocument();
    expect(screen.getByText("Acciones principales")).toBeInTheDocument();
    expect(screen.getByText("Bandeja de la jornada")).toBeInTheDocument();
  });
});
