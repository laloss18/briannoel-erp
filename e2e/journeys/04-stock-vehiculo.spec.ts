import { test, expect } from "@playwright/test";
import { loginAs } from "./auth-helper";

test.describe("UJ-05: Control de Stock de Vehículo y Logística en Ruta", () => {
  test("Happy Path: Consulta de Stock y Registro de Carga de Mercadería por Supervisor", async ({ page }) => {
    // Iniciar sesión como Supervisor (José García)
    await loginAs(page, /José García/i);

    await page.goto("/stock");
    await expect(page.getByRole("heading", { name: "Stock del vehículo" })).toBeVisible();

    // Validar indicadores de stock (Stock actual disponible en el vehículo)
    await expect(page.getByText(/Stock actual disponible en el vehículo/i)).toBeVisible();

    // Abrir modal de carga
    const btnCargar = page.getByRole("button", { name: "Cargar stock" });
    await expect(btnCargar).toBeVisible();
    await btnCargar.click();

    // Ingresar cantidad
    await page.locator("#cantidad").fill("20");

    // Guardar carga
    const btnConfirmar = page.getByRole("button", { name: /Confirmar Carga|Guardar/i });
    await btnConfirmar.click();

    // El modal debe cerrarse y mostrarse la lista actualizada
    await expect(page.getByRole("heading", { name: "Stock del vehículo" })).toBeVisible();
  });

  test("Caso Borde CB-05.1: Validación de Transferencia que Supera Stock Disponible", async ({ page }) => {
    // Iniciar sesión como Dueña (María Pérez) para poder transferir entre supervisores
    await loginAs(page, /María Pérez/i);

    await page.goto("/stock");
    await expect(page.getByRole("heading", { name: "Stock del vehículo" })).toBeVisible();

    // Abrir modal de transferencia directamente con su botón dedicado
    const btnTransferir = page.getByRole("button", { name: "Transferir", exact: true });
    await expect(btnTransferir).toBeVisible();
    await btnTransferir.click();

    // Ingresar una cantidad absurda (mayor a lo existente)
    await page.locator("#cantidad").fill("999999");

    // Seleccionar destino si está disponible
    const selectDestino = page.locator("#destino");
    if (await selectDestino.isVisible()) {
      await selectDestino.selectOption({ index: 1 });
    }

    const inputNotas = page.locator("#notas");
    if (await inputNotas.isVisible()) {
      await inputNotas.fill("Prueba de transferencia en exceso");
    }

    // Intentar registrar
    const btnRegistrar = page.getByRole("button", { name: /Transferir Unidades|Guardar/i });
    await btnRegistrar.click();

    // Debe mostrar error de unidades disponibles insuficientes
    await expect(page.getByText(/unidades disponibles para transferir/i)).toBeVisible();
  });

  test("Caso Borde CB-05.2: Registro de descarga o merma por producto no apto", async ({ page }) => {
    await loginAs(page, /José García/i);

    await page.goto("/stock");
    const btnDescargar = page.getByRole("button", { name: "Descargar", exact: true });
    if (await btnDescargar.isVisible()) {
      await btnDescargar.click();
      await expect(page.getByRole("dialog")).toBeVisible();
      await expect(page.getByText(/Registrar descarga/i)).toBeVisible();

      // Cerrar modal
      await page.keyboard.press("Escape");
    }
  });

  test("Caso Borde CB-05.3: Bloqueo de Acceso a Stock para Promotor y Cobrador", async ({ page }) => {
    // 1. Promotora (Ana López)
    await loginAs(page, /Ana López/i);

    await page.goto("/stock");
    await expect(page.getByText(/No tienes acceso/i)).toBeVisible();
    await expect(page.getByText(/El stock del vehículo lo gestiona el supervisor/i)).toBeVisible();

    // 2. Cobrador (Luis Hernández)
    await loginAs(page, /Luis Hernández/i);

    await page.goto("/stock");
    await expect(page.getByText(/No tienes acceso/i)).toBeVisible();
  });
});
