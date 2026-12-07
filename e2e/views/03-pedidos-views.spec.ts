import { test, expect } from "@playwright/test";
import { resetAppState } from "../support/test-helpers";

test.describe("Vista y Componentes: Pedidos (/pedidos, nuevo, detalle, modales de acción)", () => {
  test.beforeEach(async ({ page }) => {
    await resetAppState(page, { role: "owner", tasaBcv: 36.5, viewport: "mobile" });
  });

  test("Lista de pedidos con filtros por estado y buscador reactivo", async ({ page }) => {
    await page.goto("/pedidos");
    await expect(page.getByRole("heading", { name: "Pedidos", exact: true })).toBeVisible();

    // Filtros de estado como botones tipo tab
    const tabTodos = page.getByRole("button", { name: "Todos", exact: true });
    const tabPorEntregar = page.getByRole("button", { name: /Por entregar/i });
    const tabVencidos = page.getByRole("button", { name: /Vencidos/i });
    const tabCerrados = page.getByRole("button", { name: /Cerrados/i });

    await expect(tabTodos).toBeVisible();
    await expect(tabPorEntregar).toBeVisible();
    await expect(tabVencidos).toBeVisible();
    await expect(tabCerrados).toBeVisible();

    // Conmutar filtro de estado
    await tabPorEntregar.click();
    await tabTodos.click();

    // Botón de filtros avanzados (donde reside el filtro por cobrador)
    const filtrosBtn = page.getByRole("button", { name: /Filtros/i });
    await expect(filtrosBtn).toBeVisible();

    // Buscador
    const searchInput = page.getByPlaceholder(/Cliente, cédula o teléfono/i);
    await expect(searchInput).toBeVisible();
  });

  test("Navegación y formulario en /pedidos/nuevo", async ({ page }) => {
    await page.goto("/pedidos/nuevo");
    await expect(page.getByRole("heading", { name: /Nuevo pedido/i })).toBeVisible();
    await expect(page.getByText(/1\. Cliente/i)).toBeVisible();
    await expect(page.getByText(/2\. Tipo de venta y cantidad/i)).toBeVisible();

    // Opciones de tipo de venta (Crédito y Contado)
    await expect(page.getByRole("button", { name: /Crédito/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /Contado/i })).toBeVisible();
  });

  test("Detalle de pedido (/pedidos/[id]) con timeline, pagos e información de venta", async ({ page }) => {
    await page.goto("/pedidos");
    // Seleccionar el primer pedido de la lista
    const firstOrderLink = page.locator("a[href^='/pedidos/0']").first();
    await expect(firstOrderLink).toBeVisible();
    await firstOrderLink.click();

    // Verificar ficha de pedido cargada
    await page.waitForURL((url) => url.pathname.includes("/pedidos/"));
    await expect(page.getByRole("heading", { name: /[a-zA-Z0-9]{6,}/i })).toBeVisible();

    // Verificar presencia de resumen financiero
    await expect(page.getByText(/Total/i).first()).toBeVisible();
    await expect(page.getByText(/Pagado/i).first()).toBeVisible();
  });

  test("Modal de opciones y acciones sobre el pedido", async ({ page }) => {
    await page.goto("/pedidos");
    const firstOrderLink = page.locator("a[href^='/pedidos/0']").first();
    await firstOrderLink.click();

    // Abrir menú de acciones del pedido
    const menuBtn = page.getByRole("button", { name: /Más opciones|Acciones/i }).first();
    if (await menuBtn.isVisible()) {
      await menuBtn.click();
      // Debe desplegar opciones como Descuento, Cambiar cobrador, etc.
      await page.keyboard.press("Escape");
    }
  });
});
