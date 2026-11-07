import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { CapsuleToggle } from "@/components/ui/capsule-toggle";

describe("CapsuleToggle", () => {
  const options = [
    { value: "VES", label: "Bs Bolívares" },
    { value: "USD", label: "$ Dólares" },
  ];

  it("renders all options with active state indicated", () => {
    render(<CapsuleToggle value="VES" options={options} onChange={vi.fn()} />);

    expect(screen.getByRole("button", { name: "Bs Bolívares" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "$ Dólares" })).toHaveAttribute("aria-pressed", "false");
  });

  it("calls onChange when an option is tapped", () => {
    const handleChange = vi.fn();
    render(<CapsuleToggle value="VES" options={options} onChange={handleChange} />);

    fireEvent.click(screen.getByRole("button", { name: "$ Dólares" }));
    expect(handleChange).toHaveBeenCalledWith("USD");
  });
});
