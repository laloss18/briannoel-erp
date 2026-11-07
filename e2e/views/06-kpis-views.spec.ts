import { test, expect } from "@playwright/test";
import { resetAppState } from "../support/test-helpers";

test.describe("Vista y Componentes: KPIs & Rendimiento (/kpis, gráficos, BPP y roles)", () => {
  test("Vista de KPIs para Owner (Visión de Negocio, BPP y gráficos)", async ({ page }) => {
    await resetAppState(page, { role: "owner", tasaBcv: 36.5, viewport: "desktop" });
    await page.goto("/kpis");

    await expect(page.getByRole("heading", { name: "KPIs", exact: true })).toBeVisible();
    await expect(page.getByText(/Negocio/i).first()).toBeVisible();

    // Filtros de período
    const filterBtn = page.getByRole("button", { name: /7D|15D|30D|Mes|Todo|7 días/i }).first();
    await expect(filterBtn).toBeVisible();

    // Bloque o gráfica de envejecimiento de deuda
    await expect(page.getByText(/Envejecimiento|Antigüedad|Mora|Cartera/i).first()).toBeVisible();
  });

  test("Restricción de visión para rol Promotor (Solo 'Mi desempeño')", async ({ page }) => {
    await resetAppState(page, { role: "promotor", tasaBcv: 36.5, viewport: "mobile" });
    await page.goto("/kpis");

    await expect(page.getByRole("heading", { name: "KPIs", exact: true })).toBeVisible();
    await expect(page.getByText(/Mi desempeño/i).first()).toBeVisible();
    // No debe ver indicadores ejecutivos globales
    await expect(page.getByText(/Visión general del negocio/i)).not.toBeVisible();
  });
});
