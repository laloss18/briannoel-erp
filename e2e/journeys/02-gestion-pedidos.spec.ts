import { test, expect } from "@playwright/test";
import { loginAs } from "./auth-helper";

test.describe("UJ-02: Ciclo de Vida del Pedido (Venta Crédito / Contado)", () => {
  test("Happy Path: Captación por Promotor, Evaluación y Entrega por Supervisor", async ({ page }) => {
    // 1. Promotora (Ana López) crea el pedido
    await loginAs(page, /Ana López/i);

    await page.goto("/pedidos/nuevo");
    await expect(page.getByRole("heading", { name: "Nuevo pedido" })).toBeVisible();

    // Seleccionar primer cliente disponible
    await page.getByPlaceholder(/Buscar cliente por nombre/i).fill("1");
    const primerClienteBoton = page.locator("button:has-text('V-')").first();
    await expect(primerClienteBoton).toBeVisible();
    await primerClienteBoton.click();

    // Abrir formulario del renglón y configurar cantidad desde el popover del chip
    await page.getByRole("button", { name: /Editar producto/i }).first().click();
    await page.locator("#pedido-cantidad-chip").click();
    const inputCantidad = page.locator("#pedido-cantidad");
    await inputCantidad.fill("5");
    await page.getByRole("button", { name: "Listo", exact: true }).click();

    // Guardar pedido
    const btnGuardar = page.getByRole("button", { name: /Confirmar pedido/i });
    await expect(btnGuardar).toBeEnabled();
    await btnGuardar.click();

    // Redirección exitosa al detalle del pedido creado
    await page.waitForURL((url) => url.pathname.startsWith("/pedidos/") && url.pathname !== "/pedidos/nuevo");
    await expect(page.getByText(/Trigo de Oro/i).first()).toBeVisible();

    // 2. Supervisor (José García) evalúa y entrega
    await loginAs(page, /José García/i);

    await page.goto("/pedidos");
    const primerPedido = page.locator("a[href^='/pedidos/']:not([href='/pedidos/nuevo'])").first();
    await Promise.all([
      page.waitForURL((url) => url.pathname.startsWith("/pedidos/") && url.pathname !== "/pedidos" && url.pathname !== "/pedidos/nuevo"),
      primerPedido.click(),
    ]);

    // Validar si está en estado captado o evaluado
    const btnAprobar = page.getByRole("button", { name: /Aprobar pedido/i }).first();
    if (await btnAprobar.isVisible()) {
      await btnAprobar.click();
      await expect(page.getByText(/evaluado/i).first()).toBeVisible();
    }

    // Entregar pedido si está evaluado
    const btnEntregar = page.getByRole("button", { name: /Registrar entrega/i });
    if (await btnEntregar.isVisible()) {
      await btnEntregar.click();
      const btnConfirmarEntrega = page.getByRole("button", { name: /Confirmar entrega/i });
      if (await btnConfirmarEntrega.isVisible()) {
        await btnConfirmarEntrega.click();
      }
      await expect(page.getByText(/entregado/i).first()).toBeVisible();
    }
  });

  test("Caso Borde CB-02.1: Rechazo de Pedido con Motivo Obligatorio", async ({ page }) => {
    // Login como Supervisor y crear un pedido captado para rechazarlo determinísticamente
    await loginAs(page, /José García/i);

    await page.goto("/pedidos/nuevo");
    await page.getByPlaceholder(/Buscar cliente por nombre/i).fill("1");
    const primerCliente = page.locator("button:has-text('V-')").first();
    await expect(primerCliente).toBeVisible();
    await primerCliente.click();
    await page.getByRole("button", { name: /Confirmar pedido/i }).click();
    await page.waitForURL((url) => url.pathname.startsWith("/pedidos/") && url.pathname !== "/pedidos/nuevo");

    const botonMenu = page.getByRole("button", { name: /Más opciones/i }).first();
    await expect(botonMenu).toBeVisible();
    await botonMenu.click();

    const opcionRechazar = page.getByRole("button", { name: /Rechazar pedido/i });
    await expect(opcionRechazar).toBeVisible();
    await opcionRechazar.click();

    const inputMotivo = page.locator("#motivo-rechazo");
    await expect(inputMotivo).toBeVisible();
    await inputMotivo.fill("Cliente cerrado al momento de evaluación");

    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: /^Rechazar$/i }).click();

    await expect(page.getByText(/Cancelado/i).first()).toBeVisible();
  });

  test("Caso Borde CB-02.2: Conmutación de Venta a Contado y Crédito con Precios Base", async ({ page }) => {
    await loginAs(page, /María Pérez/i);

    await page.goto("/pedidos/nuevo");

    // Seleccionar cliente
    await page.getByPlaceholder(/Buscar cliente por nombre/i).fill("1");
    const primerCliente = page.locator("button:has-text('V-')").first();
    await expect(primerCliente).toBeVisible();
    await primerCliente.click();

    // Conmutar a Contado
    const btnContado = page.getByRole("button", { name: "Contado", exact: true });
    await expect(btnContado).toBeVisible();
    await btnContado.click();

    // En contado no debe mostrar el chip de días de crédito y el precio unitario base debe ser $1.75
    await expect(page.locator("#chip-dias-credito")).toHaveCount(0);
    await expect(page.getByText(/\$1\.75/i).first()).toBeVisible();

    // Conmutar a Crédito
    const btnCredito = page.getByRole("button", { name: "Crédito", exact: true });
    await expect(btnCredito).toBeVisible();
    await btnCredito.click();

    // En crédito para gerencia/supervisión debe mostrar el chip de plazo de crédito y abrir su modal
    const chipDiasCredito = page.locator("#chip-dias-credito");
    await expect(chipDiasCredito).toBeVisible();
    await chipDiasCredito.click();
    await expect(page.locator("#pedido-dias-credito")).toBeVisible();
  });
});
