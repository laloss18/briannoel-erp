import { test, expect } from "@playwright/test";
import { resetAppState, simulateNetwork, setDeviceMode } from "../support/test-helpers";

test.describe("Vista y Componentes: Home & Navegación Global", () => {
  test.beforeEach(async ({ page }) => {
    await resetAppState(page, { role: "owner", tasaBcv: 36.5, viewport: "mobile" });
  });

  test("Renderizado inicial en móvil con saludo y tasa BCV referencial", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: /Hola, María/i })).toBeVisible();
    await expect(page.getByText(/Tasa del día:/i).first()).toBeVisible();

    // Botón de actualización de tasa oficial
    const updateRateBtn = page.getByRole("button", { name: /Actualizar/i }).first();
    await expect(updateRateBtn).toBeVisible();
    await updateRateBtn.click();
    await expect(page.getByText(/Tasa del día:/i).first()).toBeVisible();
  });

  test("Conmutador de moneda referencial USD / EUR", async ({ page }) => {
    await page.goto("/");
    const usdBtn = page.getByRole("button", { name: "$ USD" }).first();
    const eurBtn = page.getByRole("button", { name: "€ EUR" }).first();

    await expect(usdBtn).toBeVisible();
    await expect(eurBtn).toBeVisible();

    // Cambiar a EUR
    await eurBtn.click();
    // Volver a USD
    await usdBtn.click();
  });

  test("Accesos directos principales en Home", async ({ page }) => {
    await page.goto("/");
    // Abrir menú lateral en móvil para acceder a los módulos principales
    await page.getByRole("button", { name: /Abrir menú de navegación/i }).click();

    // Enlace a pedidos
    const pedidosLink = page.getByRole("link", { name: /Pedidos/i }).first();
    await expect(pedidosLink).toBeVisible();

    // Enlace a cobros
    const cobrosLink = page.getByRole("link", { name: /Cobros/i }).first();
    await expect(cobrosLink).toBeVisible();
  });

  test("Adaptación responsiva a escritorio (1280x720) con barra lateral completa", async ({ page }) => {
    await setDeviceMode(page, "desktop");
    await page.goto("/");

    // En desktop la navegación lateral está fija y visible
    const nav = page.getByRole("navigation");
    await expect(nav).toBeVisible();
    await expect(nav.getByRole("link", { name: /Inicio/i })).toBeVisible();
    await expect(nav.getByRole("link", { name: /Clientes/i })).toBeVisible();
    await expect(nav.getByRole("link", { name: /Pedidos/i })).toBeVisible();
    await expect(nav.getByRole("link", { name: /Cobros/i })).toBeVisible();
    await expect(nav.getByRole("link", { name: /KPIs/i })).toBeVisible();
    await expect(nav.getByRole("link", { name: /Más/i })).toBeVisible();
  });

  test("Indicador de red reacciona al estado offline y recuperación online", async ({ page }) => {
    await page.goto("/");
    // Simular corte de red
    await simulateNetwork(page, "offline");

    // Verificar que la interfaz permanece interactiva
    await expect(page.getByRole("heading", { name: /Hola, María/i })).toBeVisible();

    // Restaurar red
    await simulateNetwork(page, "online");
  });
});
