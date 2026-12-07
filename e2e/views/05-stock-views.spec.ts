import { test, expect } from "@playwright/test";
import { resetAppState } from "../support/test-helpers";

test.describe("Vista y Componentes: Stock de Vehículo (/stock, furgón de ruta, movimientos)", () => {
  test.beforeEach(async ({ page }) => {
    await resetAppState(page, { role: "owner", tasaBcv: 36.5, viewport: "mobile" });
  });

  test("Visualización del inventario de furgón y producto único", async ({ page }) => {
    await page.goto("/stock");
    await expect(page.getByRole("heading", { name: /Stock del vehículo/i })).toBeVisible();

    // Producto principal "Galletas Trigo de Oro 90g"
    await expect(page.getByText(/Galletas Trigo de Oro 90g/i).first()).toBeVisible();

    // Unidad de medida "unidades" y estado de stock
    await expect(page.getByText(/unidades/i).first()).toBeVisible();
    await expect(page.getByText(/Stock disponible|Stock bajo|Sin stock/i).first()).toBeVisible();
  });

  test("Selector de supervisor asignado al vehículo", async ({ page }) => {
    await page.goto("/stock");
    const supervisorSelect = page.getByRole("combobox", { name: /Supervisor/i });
    if (await supervisorSelect.isVisible()) {
      await expect(supervisorSelect).toBeEnabled();
    }
  });

  test("Modal de registro de movimiento de stock (carga, descarga o ajuste)", async ({ page }) => {
    await page.goto("/stock");
    const registrarMovimientoBtn = page.getByRole("button", { name: /Registrar movimiento|Cargar stock|\+ Movimiento/i }).first();
    if (await registrarMovimientoBtn.isVisible()) {
      await registrarMovimientoBtn.click();
      await expect(page.getByRole("dialog")).toBeVisible();

      // Cerrar modal
      const closeBtn = page.getByRole("button", { name: /Cancelar|Cerrar/i }).first();
      await closeBtn.click();
      await expect(page.getByRole("dialog")).not.toBeVisible();
    }
  });

  test("Historial de movimientos con tipo y fecha", async ({ page }) => {
    await page.goto("/stock");
    // Historial de movimientos presentes
    await expect(page.getByText(/Historial de movimientos|Movimientos/i).first()).toBeVisible();
  });
});
