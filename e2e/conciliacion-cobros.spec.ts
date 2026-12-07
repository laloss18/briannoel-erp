import { test, expect } from "@playwright/test";

const ARTIFACT_DIR = "C:/Users/Luis/.gemini/antigravity/brain/38a48d7d-bc35-4556-9355-381ec93ac3dc";

test.describe("Cierre de Caja y Conciliación Masiva (ADR-37)", () => {
  test("flujo completo de arqueo y verificación en lote como owner", async ({ page }) => {
    // 1. Iniciar sesión como Dueña (María Pérez)
    await page.goto("/login");
    await page.getByRole("button", { name: /María Pérez/i }).click();
    await page.waitForURL("**/");

    // 2. Navegar a /cobros
    await page.goto("/cobros");
    await expect(page.getByRole("heading", { name: "Cobros", exact: true })).toBeVisible();

    // 3. Verificar panel de arqueo de caja
    await expect(page.getByText("Arqueo de jornada")).toBeVisible();

    // 4. Desplegar desglose por método de pago
    const btnDesglose = page.getByTestId("cash-close-breakdown-toggle");
    await btnDesglose.click();
    await expect(page.getByText(/desglose por método de pago/i)).toBeVisible();

    // 5. Activar modo selección mediante pulsación prolongada en una tarjeta pendiente
    const firstReceipt = page.getByText(/REC-\d+/).first();
    await firstReceipt.scrollIntoViewIfNeeded();
    const box = await firstReceipt.boundingBox();
    expect(box).not.toBeNull();
    if (box) {
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.waitForTimeout(550);
      await page.mouse.up();
    }

    await expect(page.getByRole("button", { name: /^Listo$/i })).toBeVisible();

    // 6. Validar presencia de la barra flotante de conciliación
    const btnVerificarLote = page.getByRole("button", { name: /verificar \(\d+\)/i });
    await expect(btnVerificarLote).toBeVisible();

    // 8. Abrir modal de confirmación
    await btnVerificarLote.click();
    await expect(page.getByText("Confirmar verificación masiva")).toBeVisible();

    // 9. Confirmar verificación
    const btnConfirmar = page.getByRole("button", { name: /confirmar verificación/i });
    await btnConfirmar.click();

    // Screenshot final del arqueo conciliado
    await page.screenshot({ path: `${ARTIFACT_DIR}/e2e-cierre-caja-conciliacion.png` });
  });
});
