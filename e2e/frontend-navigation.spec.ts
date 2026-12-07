import { expect, test } from "@playwright/test";

const ARTIFACT_DIR =
  "C:/Users/Luis/.gemini/antigravity/brain/38a48d7d-bc35-4556-9355-381ec93ac3dc";

test.describe("Briannoel ERP — Navegación integral en todas las pestañas", () => {
  test("Flujo Desktop (1280×800) por todas las vistas principales y formularios", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });

    // 1. Login como Dueño (María Pérez) y vista de Inicio
    await page.goto("/login");
    await page.getByRole("button", { name: /María Pérez/i }).click();
    await expect(page.locator("header").first()).toBeVisible();
    await page.screenshot({ path: `${ARTIFACT_DIR}/e2e-desktop-home.png` });

    // 2. Clientes y Nuevo Cliente
    await page.goto("/clientes");
    await expect(page.getByRole("heading", { name: "Clientes", exact: true })).toBeVisible();

    await page.goto("/clientes/nuevo");
    await expect(page.getByRole("heading", { name: "Capturar cliente", exact: true })).toBeVisible();
    await expect(page.getByText("1. Datos del cliente y contacto")).toBeVisible();

    // 3. Pedidos y Nuevo Pedido (layout 2 columnas en desktop)
    await page.goto("/pedidos");
    await expect(page.getByRole("heading", { name: "Pedidos", exact: true })).toBeVisible();

    await page.goto("/pedidos/nuevo");
    await expect(page.getByRole("heading", { name: "Nuevo pedido", exact: true })).toBeVisible();
    await expect(page.getByText("1. Cliente")).toBeVisible();
    await page.screenshot({ path: `${ARTIFACT_DIR}/e2e-desktop-nuevo-pedido.png` });

    // 4. Cobros (botón único Registrar cobro en PageHeader)
    await page.goto("/cobros");
    await expect(page.getByRole("heading", { name: "Cobros", exact: true })).toBeVisible();
    const botonesRegistrar = page.getByRole("button", { name: "Registrar cobro" });
    await expect(botonesRegistrar).toHaveCount(1);

    // 5. KPIs (modularizado + gráficos cargados dinámicamente)
    await page.goto("/kpis");
    await expect(page.getByRole("heading", { name: "KPIs", exact: true })).toBeVisible();
    await expect(page.getByText("Índice de recaudación por cohorte")).toBeVisible();
    await expect(page.getByText("Cartera vencida por zona")).toBeVisible();
    await page.screenshot({ path: `${ARTIFACT_DIR}/e2e-desktop-kpis.png` });

    // 6. Stock (layout 2 columnas en desktop)
    await page.goto("/stock");
    await expect(page.getByRole("heading", { name: "Stock del vehículo", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Cargar stock" })).toBeVisible();
    await page.screenshot({ path: `${ARTIFACT_DIR}/e2e-desktop-stock.png` });

    // 7. Más, Zonas, Ajustes y Perfil
    await page.goto("/mas");
    await expect(page.getByRole("heading", { name: "Más", exact: true })).toBeVisible();

    await page.goto("/mas/zonas");
    await expect(page.getByRole("heading", { name: "Gestión de Zonas", exact: true })).toBeVisible();

    await page.goto("/mas/ajustes");
    await expect(page.getByRole("heading", { name: "Ajustes", exact: true })).toBeVisible();

    await page.goto("/mas/perfil");
    await expect(page.getByRole("heading", { name: "Mi perfil", exact: true })).toBeVisible();
  });

  test("Flujo Móvil (375×812) con menú móvil, FAB y targets táctiles", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });

    await page.goto("/login");
    await page.getByRole("button", { name: /María Pérez/i }).click();
    await expect(page.getByRole("button", { name: "Abrir menú de navegación" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Acciones principales" })).toBeVisible();

    await page.goto("/pedidos/nuevo");
    await expect(page.getByRole("heading", { name: "Nuevo pedido", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Confirmar pedido" }).last()).toBeVisible();
    await page.screenshot({ path: `${ARTIFACT_DIR}/e2e-mobile-nuevo-pedido.png` });
  });
});
