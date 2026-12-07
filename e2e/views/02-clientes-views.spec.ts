import { test, expect } from "@playwright/test";
import { resetAppState } from "../support/test-helpers";

test.describe("Vista y Componentes: Clientes (/clientes, nuevo, detalle, editar)", () => {
  test.beforeEach(async ({ page }) => {
    await resetAppState(page, { role: "owner", tasaBcv: 36.5, viewport: "mobile" });
  });

  test("Lista de clientes con barra de búsqueda y botón de nuevo cliente", async ({ page }) => {
    await page.goto("/clientes");
    await expect(page.getByRole("heading", { name: "Clientes", exact: true })).toBeVisible();

    const searchInput = page.getByPlaceholder(/Buscar por nombre, cédula o teléfono/i);
    await expect(searchInput).toBeVisible();

    // Buscar un cliente conocido de mocks
    await searchInput.fill("La Candelaria");
    await expect(page.getByText(/La Candelaria/i).first()).toBeVisible();

    // Limpiar búsqueda
    await searchInput.fill("");
  });

  test("Modal de filtros avanzados de clientes", async ({ page }) => {
    await page.goto("/clientes");
    const filterBtn = page.getByRole("button", { name: /Filtros/i }).first();
    await expect(filterBtn).toBeVisible();
    await filterBtn.click();

    // Modal de filtros visible con título exacto
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(page.getByRole("heading", { name: /Filtros y orden/i })).toBeVisible();

    // Cerrar modal
    const closeBtn = page.getByRole("button", { name: /Aplicar filtros|Cerrar/i }).first();
    await closeBtn.click();
    await expect(page.getByRole("dialog")).not.toBeVisible();
  });

  test("Formulario de alta en /clientes/nuevo", async ({ page }) => {
    await page.goto("/clientes/nuevo");
    await expect(page.getByRole("heading", { name: /Capturar cliente/i })).toBeVisible();

    // Verificar campos primarios
    await expect(page.getByLabel(/Nombre del cliente o negocio/i)).toBeVisible();
    await expect(page.getByLabel(/Teléfono/i)).toBeVisible();
    await expect(page.getByLabel(/Cédula o RIF/i)).toBeVisible();
    await expect(page.getByLabel(/Dirección/i)).toBeVisible();

    // Botón de guardar presente
    await expect(page.getByRole("button", { name: /^Guardar$/i })).toBeVisible();
  });

  test("Ficha de detalle de cliente y acciones de contacto", async ({ page }) => {
    await page.goto("/clientes");
    // Acciones de contacto directas en tarjeta
    await expect(page.getByRole("link", { name: /Llamar/i }).first()).toBeVisible();
    await expect(page.getByRole("link", { name: /WhatsApp/i }).first()).toBeVisible();

    // Clic en la primera tarjeta de cliente para ir a detalle
    const firstCustomerLink = page.locator("a[href^='/clientes/']").first();
    await expect(firstCustomerLink).toBeVisible();
    await firstCustomerLink.click();

    // Ficha de detalle cargada
    await page.waitForURL((url) => url.pathname.includes("/clientes/"));
    await expect(page.getByRole("heading", { name: /Cliente|Minimarket|Bodegón|Abasto/i }).first()).toBeVisible();
    await expect(page.getByRole("button", { name: /^Nuevo pedido$/i })).toBeVisible();
    await expect(page.locator("button:has-text('Nuevo pedido') + button:has-text('Cobrar')")).toHaveCount(0);
    await expect(page.getByTestId("order-card").first()).toBeVisible();
  });

  test("Navegación a /clientes/[id]/editar con formulario precargado", async ({ page }) => {
    await page.goto("/clientes");
    const firstCustomerLink = page.locator("a[href^='/clientes/']").first();
    const href = await firstCustomerLink.getAttribute("href");
    expect(href).toBeTruthy();

    await page.goto(`${href}/editar`);
    await expect(page.getByRole("heading", { name: /Editar cliente/i })).toBeVisible();
    const nameInput = page.getByLabel(/Nombre del cliente o negocio/i);
    await expect(nameInput).toBeVisible();
    expect(await nameInput.inputValue()).not.toBe("");
  });

  test("Tarjeta de cliente con score circular semáforo, tooltip al tocar y pedidos separados", async ({ page }) => {
    await page.goto("/clientes");
    const firstCard = page.getByTestId("customer-card").first();
    await expect(firstCard).toBeVisible();

    const scoreBtn = firstCard.getByRole("button", { name: /Score crediticio/i });
    await expect(scoreBtn).toBeVisible();
    await scoreBtn.click();

    await expect(firstCard.getByRole("tooltip")).toBeVisible();
  });
});
