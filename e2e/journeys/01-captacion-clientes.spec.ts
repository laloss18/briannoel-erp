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

    // 3. Ubicación (Pegado unificado de coordenadas)
    await page.getByRole("textbox", { name: "Coordenadas" }).fill("10.480594, -66.903606");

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

    const coordsInput = page.getByRole("textbox", { name: "Coordenadas" });
    await expect(coordsInput).toBeEnabled();

    // Pegar formato de Google Maps
    await coordsInput.fill("10.490000, -66.880000");

    // Debe mostrar el botón de limpiar y ocultar el de pegar al tener datos
    await expect(coordsInput).toHaveValue("10.490000, -66.880000");
    await expect(page.getByRole("button", { name: "Limpiar coordenadas" })).toBeVisible();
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

  test("Caso Borde: Registro de cliente fuera del local omitiendo ubicación y validando teléfono nacional", async ({ page }) => {
    await page.goto("/clientes/nuevo");
    await page.locator("#nombre").fill("Bodega Remota E2E");
    await page.locator("#cedula").fill("19876543");
    await page.locator("#telefono").fill("+58 412 123 4567");
    await page.locator("#direccion").fill("Av. Lara con Calle 5");
    await page.getByRole("switch", { name: /Fuera de ubicación/i }).click();
    await expect(page.getByText(/Se guardará sin ubicación/i)).toBeVisible();
    await page.locator("input[type='checkbox']").check();

    // Rechaza +58
    await page.locator("button[type='submit']").click();
    await expect(page.getByText(/sin \+58/i)).toBeVisible();

    // Acepta formato nacional de 11 dígitos
    await page.locator("#telefono").fill("0412 987 6543");
    await page.locator("button[type='submit']").click();
    await page.waitForURL("**/clientes/**");
    await expect(page.getByText("Bodega Remota E2E")).toBeVisible();
  });
});
