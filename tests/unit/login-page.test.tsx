import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import LoginPage from "@/app/(auth)/login/page";
import * as sessionModule from "@/lib/session/session-provider";
import * as dataModule from "@/lib/data";

describe("LoginPage", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("renders demo user list and signs in immediately when authMode === 'mock'", async () => {
    const signInMock = vi.fn();
    vi.spyOn(sessionModule, "useSession").mockReturnValue({
      user: null,
      ready: true,
      authMode: "mock",
      signIn: signInMock,
      signInWithPassword: vi.fn(async () => ({ error: null })),
      sendPasswordReset: vi.fn(async () => ({ error: null })),
      updatePassword: vi.fn(async () => ({ error: null })),
      signOut: vi.fn(),
      updateUser: vi.fn(),
    });

    vi.spyOn(dataModule, "getDataProvider").mockReturnValue({
      listProfiles: vi.fn(async () => [
        {
          id: "u-owner",
          role: "owner",
          name: "María Pérez",
          phone: "+584121112233",
          email: "maria@briannoel.com",
          created_at: "2026-12-01T00:00:00Z",
          updated_at: "2026-12-01T00:00:00Z",
        },
      ]),
    } as unknown as ReturnType<typeof dataModule.getDataProvider>);

    render(<LoginPage />);

    expect(screen.getByText(/modo demostración/i)).toBeInTheDocument();
    const userButton = await screen.findByRole("button", { name: /maría pérez/i });
    fireEvent.click(userButton);
    expect(signInMock).toHaveBeenCalledTimes(1);
  });

  it("renders accessible Supabase login form with autofill attributes, password visibility toggle, unblocked paste, and error banner", async () => {
    const signInWithPasswordMock = vi.fn(async () => ({
      error: "Correo o contraseña incorrectos.",
    }));

    vi.spyOn(sessionModule, "useSession").mockReturnValue({
      user: null,
      ready: true,
      authMode: "supabase",
      signIn: vi.fn(),
      signInWithPassword: signInWithPasswordMock,
      sendPasswordReset: vi.fn(async () => ({ error: null })),
      updatePassword: vi.fn(async () => ({ error: null })),
      signOut: vi.fn(),
      updateUser: vi.fn(),
    });

    render(<LoginPage />);

    const emailInput = screen.getByLabelText(/correo electrónico/i);
    const passwordInput = screen.getByLabelText(/^contraseña/i);

    expect(emailInput).toHaveAttribute("autocomplete", "username");
    expect(emailInput).toHaveAttribute("aria-invalid", "false");
    expect(passwordInput).toHaveAttribute("autocomplete", "current-password");
    expect(passwordInput).toHaveAttribute("type", "password");
    expect(passwordInput).toHaveAttribute("aria-invalid", "false");

    // Verify paste is not blocked
    const pasteEvent = new Event("paste", { bubbles: true, cancelable: true });
    passwordInput.dispatchEvent(pasteEvent);
    expect(pasteEvent.defaultPrevented).toBe(false);

    // Toggle password visibility
    const toggleBtn = screen.getByRole("button", { name: "Mostrar contraseña" });
    fireEvent.click(toggleBtn);
    expect(passwordInput).toHaveAttribute("type", "text");
    expect(screen.getByRole("button", { name: "Ocultar contraseña" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    // Submit with valid format but wrong credentials -> renders alert banner
    fireEvent.change(emailInput, { target: { value: "owner@briannoel.com" } });
    fireEvent.change(passwordInput, { target: { value: "wrongpass123" } });
    fireEvent.click(screen.getByRole("button", { name: "Iniciar sesión" }));

    await waitFor(() => {
      expect(signInWithPasswordMock).toHaveBeenCalledWith("owner@briannoel.com", "wrongpass123");
      expect(screen.getByRole("alert")).toHaveTextContent("Correo o contraseña incorrectos.");
    });
  });
});
