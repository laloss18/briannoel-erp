import type { Page } from "@playwright/test";

export async function loginAs(page: Page, nombre: string | RegExp) {
  // Ir a login, limpiar sesión en localStorage para forzar pantalla de selección
  await page.goto("/login");
  await page.evaluate(() => {
    try {
      localStorage.removeItem("briannoel.session.user");
      localStorage.setItem("briannoel.tasa_bcv", "36.50");
    } catch {
      // ignore
    }
  });
  await page.goto("/login");
  await page.getByRole("button", { name: nombre }).click();
  await page.waitForURL((url) => !url.pathname.includes("/login"));
}
