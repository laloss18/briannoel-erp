import { test, expect } from "@playwright/test";
import { resetAppState, setDeviceMode } from "../support/test-helpers";

test.describe("Vista y Componentes: Autenticación & Login (/login, roles y persistencia)", () => {
  test("Pantalla de login lista perfiles de todos los roles de la empresa", async ({ page }) => {
    await setDeviceMode(page, "mobile");
    await page.goto("/login");

    // Limpiar sesión para asegurar visibilidad del listado
    await page.evaluate(() => localStorage.removeItem("briannoel.session.user"));
    await page.goto("/login");

    await expect(page.getByRole("heading", { name: "Briannoel ERP" })).toBeVisible();
    await expect(page.getByText(/Venta de campo en ruta/i)).toBeVisible();

    // Comprobar la presencia de los 5 roles
    await expect(page.getByRole("button", { name: /Dueño/i }).first()).toBeVisible();
    await expect(page.getByRole("button", { name: /Administrador/i }).first()).toBeVisible();
    await expect(page.getByRole("button", { name: /Supervisor/i }).first()).toBeVisible();
    await expect(page.getByRole("button", { name: /Cobrador/i }).first()).toBeVisible();
    await expect(page.getByRole("button", { name: /Promotor de ventas/i }).first()).toBeVisible();
  });

  test("Selección de perfil autentica y redirige al dashboard", async ({ page }) => {
    await setDeviceMode(page, "mobile");
    await page.goto("/login");
    await page.evaluate(() => localStorage.removeItem("briannoel.session.user"));
    await page.goto("/login");

    const promotorBtn = page.getByRole("button", { name: /Ana López/i });
    await expect(promotorBtn).toBeVisible();
    await promotorBtn.click();

    await page.waitForURL((url) => !url.pathname.includes("/login"));
    await expect(page.getByRole("heading", { name: /Hola, Ana/i })).toBeVisible();
  });

  test("Sesión activa redirige automáticamente fuera de /login", async ({ page }) => {
    await resetAppState(page, { role: "owner", tasaBcv: 36.5, viewport: "mobile" });
    await page.goto("/login");
    // Al haber sesión debe redirigir a /
    await page.waitForURL((url) => !url.pathname.includes("/login"));
    expect(page.url()).not.toContain("/login");
  });
});
