import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { BottomNav } from "./bottom-nav";

vi.mock("@/lib/session/session-provider", () => ({
  useSession: () => ({
    user: { id: "u-1", name: "Carlos Promotor", role: "promotor" },
    ready: true,
  }),
}));

vi.mock("next/navigation", () => ({
  usePathname: () => "/pedidos",
}));

describe("BottomNav component", () => {
  it("renders mobile navigation items for the current role with accessible touch links", () => {
    render(<BottomNav />);
    expect(screen.getByRole("navigation")).toBeInTheDocument();
    expect(screen.getByText("Inicio")).toBeInTheDocument();
    expect(screen.getByText("Pedidos")).toBeInTheDocument();
  });
});
