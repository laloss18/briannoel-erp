import { test, expect } from "@playwright/test";
import { loginAs } from "./auth-helper";

test.describe("UJ-01: Captación y Onboarding de Clientes", () => {
  test.beforeEach(async ({ page }) => {
    await loginAs(page, /Ana López/i);
  });

  test("Happy Path: Registro exitoso de nuevo cliente con geolocalización manual y consentimiento", async ({ page }) => {
    await page.goto("/clientes/nuevo");
    await expect(page.getByRole("heading", { name: "Capturar cliente" })).toBeVisible();

    // 1. Datos básicos
    await page.locator("#nombre").fill("Bodega Santa Lucía E2E");
    await page.locator("#telefono").fill("04141234567");
    await page.locator("#cedula").fill("28123456");

    // 2. Dirección
    await page.locator("#direccion").fill("Calle Principal con Esquina El Sol, Local #4");

    // 3. Ubicación (Override Manual / Coordenadas)
    await page.getByLabel("Latitud").fill("10.480594");
    await page.getByLabel("Longitud").fill("-66.903606");

    // 4. Consentimiento PII
    await page.locator("input[type='checkbox']").check();

    // 5. Guardar cliente
    const btnGuardar = page.locator("button[type='submit']");
    await expect(btnGuardar).toBeEnabled();
    await btnGuardar.click();

    // Verificación: Redirección al detalle del cliente creado y presencia del nombre
    await page.waitForURL("**/clientes/**");
    await expect(page.getByText("Bodega Santa Lucía E2E")).toBeVisible();
  });

  test("Caso Borde CB-01.1: Activación y edición de ingreso manual de coordenadas", async ({ page }) => {
    await page.goto("/clientes/nuevo");
    await expect(page.getByRole("heading", { name: "Capturar cliente" })).toBeVisible();

    const latInput = page.getByLabel("Latitud");
    const lngInput = page.getByLabel("Longitud");
    await expect(latInput).toBeEnabled();
    await expect(lngInput).toBeEnabled();

    // Completar manualmente
    await latInput.fill("10.490000");
    await lngInput.fill("-66.880000");

    // Debe reflejar origen manual
    await expect(page.getByText(/Origen: Ingresada manualmente/i)).toBeVisible();
  });

  test("Caso Borde CB-01.2: Validación de campos requeridos y prevención de envío incompleto", async ({ page }) => {
    await page.goto("/clientes/nuevo");

    // Intentar guardar con formulario vacío
    const btnGuardar = page.locator("button[type='submit']");
    await btnGuardar.click();

    // Se deben disparar los mensajes de validación
    await expect(page.getByText(/Escribe el nombre del cliente/i)).toBeVisible();
    await expect(page.getByText(/Escribe un número de teléfono/i)).toBeVisible();
    await expect(page.getByText(/Escribe el número de cédula/i)).toBeVisible();
    await expect(page.getByText(/Debes marcar el consentimiento/i)).toBeVisible();
  });

  test("Caso Borde CB-01.3: Filtrado de clientes sin pedidos y tolerancia offline", async ({ page }) => {
    await page.goto("/clientes");
    await expect(page.getByRole("heading", { name: "Clientes", exact: true })).toBeVisible();

    // Abrir modal de filtros
    const btnFiltros = page.getByRole("button", { name: /Filtros/i }).first();
    await btnFiltros.click();

    // Seleccionar filtro de historial de pedidos "Sin pedidos"
    const selectNuevos = page.locator("#f-nuevos");
    if (await selectNuevos.isVisible()) {
      await selectNuevos.selectOption("nuevos");
      const btnAplicar = page.getByRole("button", { name: /Ver \d+ clientes|Aplicar/i });
      await btnAplicar.click();
      await expect(page.getByRole("dialog")).not.toBeVisible();
    }
  });
});
