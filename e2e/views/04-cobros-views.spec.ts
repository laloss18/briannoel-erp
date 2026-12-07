import { test, expect } from "@playwright/test";
import { resetAppState } from "../support/test-helpers";

test.describe("Vista y Componentes: Cobros (/cobros, arqueo, conciliación y registro)", () => {
  test.beforeEach(async ({ page }) => {
    await resetAppState(page, { role: "owner", tasaBcv: 36.5, viewport: "mobile" });
  });

  test("Panel de arqueo de jornada y resumen de recaudación", async ({ page }) => {
    await page.goto("/cobros");
    await expect(page.getByRole("heading", { name: "Cobros", exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: /Arqueo de jornada/i })).toBeVisible();

    // Métricas del arqueo
    await expect(page.getByText(/Total recaudado/i)).toBeVisible();
    await expect(page.getByRole("button", { name: /Ver desglose por método/i })).toBeVisible();
  });

  test("Filtros flexibles por período de conciliación", async ({ page }) => {
    await page.goto("/cobros");

    const btnHoy = page.getByRole("button", { name: "Hoy", exact: true });
    const btnAyer = page.getByRole("button", { name: "Ayer", exact: true });
    const btnSemana = page.getByRole("button", { name: "Esta semana", exact: true });
    const btnMes = page.getByRole("button", { name: "Este mes", exact: true });

    await expect(btnHoy).toBeVisible();
    await expect(btnAyer).toBeVisible();
    await expect(btnSemana).toBeVisible();
    await expect(btnMes).toBeVisible();

    // Cambiar a Ayer y volver a Hoy
    await btnAyer.click();
    await btnHoy.click();
  });

  test("Modal de registro de cobro y selector de pedido", async ({ page }) => {
    await page.goto("/cobros");
    const fabBtn = page.getByRole("button", { name: /Acciones de cobros/i });
    const registrarBtn = page.getByRole("button", { name: /Registrar cobro/i });

    if (await fabBtn.isVisible()) {
      await fabBtn.click();
      await page.getByRole("button", { name: /Registrar Cobro/i }).click();
    } else if (await registrarBtn.isVisible() && (await registrarBtn.isEnabled())) {
      await registrarBtn.click();
    }

    // Modal abierto con título
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("heading", { name: /Registrar Cobro/i })).toBeVisible();

    // Cerrar modal
    const closeBtn = dialog.getByRole("button", { name: /Cerrar ventana|Cancelar|Cerrar/i }).first();
    await closeBtn.click();
    await expect(dialog).not.toBeVisible();
  });

  test("Desglose detallado por método de pago", async ({ page }) => {
    await page.goto("/cobros");
    const desgloseBtn = page
      .getByTestId("cash-close-summary")
      .getByRole("button", { name: /Ver desglose por método|Desglose/i });
    await expect(desgloseBtn).toBeVisible();
    await desgloseBtn.click();

    // Sección desplegada con desglose por método
    await expect(page.getByText(/Desglose por método de pago/i)).toBeVisible();

    // Contraer de nuevo
    await desgloseBtn.click();
  });

  test("Interacción de verificación/conciliación individual de cobro", async ({ page }) => {
    await page.goto("/cobros");
    // Botón de alternancia de verificación en tarjeta
    const verifyToggle = page.getByRole("button", { name: /Sin Verificar|Verificar/i }).first();
    if (await verifyToggle.isVisible()) {
      await expect(verifyToggle).toBeEnabled();
    }
  });
});
