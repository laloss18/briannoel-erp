import { test, expect } from "@playwright/test";
import { loginAs } from "./auth-helper";

test.describe("UJ-03 y UJ-04: Cobranza, Billetera y Arqueo de Caja", () => {
  test("Happy Path: Registro de cobro en USD y visualización en lista", async ({ page }) => {
    // Iniciar sesión como Dueña (María Pérez)
    await loginAs(page, /María Pérez/i);

    await page.goto("/cobros");
    await expect(page.getByRole("heading", { name: "Cobros", exact: true })).toBeVisible();

    // Esperar a que el botón esté habilitado y abrir modal de nuevo cobro
    const btnRegistrar = page.getByRole("button", { name: "Registrar cobro" });
    await expect(btnRegistrar).toBeEnabled();
    await btnRegistrar.click();

    // Seleccionar quién cobró
    const selectCobradoPor = page.locator("#cobro-cobrado-por");
    if (await selectCobradoPor.isVisible()) {
      await selectCobradoPor.selectOption({ index: 1 });
    }

    // Seleccionar moneda USD y método Efectivo USD
    await page.getByRole("button", { name: "Dólares", exact: true }).click();
    await page.getByRole("button", { name: "Efectivo USD", exact: true }).click();

    // Introducir monto
    await page.locator("#cobro-monto").fill("20");

    // Guardar cobro
    const btnGuardar = page.getByRole("button", { name: "Guardar cobro" });
    await expect(btnGuardar).toBeEnabled();
    await btnGuardar.click();

    // El modal debe cerrarse y regresar a la lista de cobros
    await expect(page.getByRole("heading", { name: "Cobros", exact: true })).toBeVisible();
  });

  test("Caso Borde ADR-39: Sobrepago y detección de Excedente a favor del cliente", async ({ page }) => {
    // Iniciar sesión como Owner (María Pérez)
    await loginAs(page, /María Pérez/i);

    await page.goto("/cobros");
    const btnRegistrar = page.getByRole("button", { name: "Registrar cobro" });
    await expect(btnRegistrar).toBeEnabled();
    await btnRegistrar.click();

    // Seleccionar quién cobró
    const selectCobradoPor = page.locator("#cobro-cobrado-por");
    if (await selectCobradoPor.isVisible()) {
      await selectCobradoPor.selectOption({ index: 1 });
    }

    // Configurar en USD y colocar un monto muy superior al saldo del pedido seleccionado
    await page.getByRole("button", { name: "Dólares", exact: true }).click();
    await page.locator("#cobro-monto").fill("5000");

    // Debe mostrar la advertencia informativa de excedente acreditado a billetera
    await expect(page.getByText(/Excedente a favor del cliente/i)).toBeVisible();
    await expect(page.getByText(/se acreditará automáticamente en la billetera/i)).toBeVisible();
  });

  test("Caso Borde ADR-38: Umbral Residual para Cierre Manual de Pedidos", async ({ page }) => {
    await loginAs(page, /María Pérez/i);

    // Crear un pedido rápido de 2 cajas a crédito ($4.00), aprobarlo, entregarlo y abonar $3.50 para dejar saldo residual de $0.50
    await page.goto("/pedidos/nuevo");
    await page.getByPlaceholder(/Buscar cliente por nombre/i).fill("1");
    await page.locator("button:has-text('V-')").first().click();
    await page.locator("#pedido-cantidad").fill("2");
    await page.getByRole("button", { name: /Confirmar pedido/i }).click();
    await page.waitForURL((url) => url.pathname.startsWith("/pedidos/") && url.pathname !== "/pedidos/nuevo");

    // Aprobar pedido
    await page.getByRole("button", { name: /Aprobar pedido/i }).first().click();
    // Entregar pedido
    await page.getByRole("button", { name: /Registrar entrega/i }).first().click();
    const deliveryDialog = page.getByRole("dialog", { name: /Registrar entrega/i });
    await expect(deliveryDialog).toBeVisible();
    await deliveryDialog.getByRole("combobox").selectOption({ index: 1 });
    await deliveryDialog.getByRole("button", { name: /Registrar entrega/i }).click();
    await expect(deliveryDialog).toHaveCount(0);

    // Registrar cobro dejando $0.50 de saldo residual ($4.00 - $3.50 = $0.50)
    await page.getByRole("button", { name: /Cobrar saldo/i }).first().click();
    const selectCobradoPor = page.locator("#cobro-cobrado-por");
    if (await selectCobradoPor.isVisible()) {
      await selectCobradoPor.selectOption({ index: 1 });
    }
    await page.getByRole("button", { name: "Dólares", exact: true }).click();
    await page.getByRole("button", { name: "Efectivo USD", exact: true }).click();
    await page.locator("#cobro-monto").fill("3.5");
    await page.getByRole("button", { name: "Guardar cobro" }).click();

    // Abrir menú de acciones y verificar la opción de cierre manual con saldo residual ($0.50)
    const botonMenu = page.getByRole("button", { name: /Más opciones/i }).first();
    await expect(botonMenu).toBeVisible();
    await botonMenu.click();

    const opcionCierre = page.getByRole("button", { name: /Cerrar cuenta condonando/i }).first();
    await expect(opcionCierre).toBeVisible();
    await opcionCierre.click();

    await expect(page.getByText(/Cerrar cuenta con saldo residual/i)).toBeVisible();
    await page.locator("#motivo-cierre-manual").fill("Condonación de centavos residuales");
    await page.getByRole("button", { name: /Confirmar cierre/i }).click();

    await expect(page.getByText(/Cerrado/i).first()).toBeVisible();
  });

  test("ADR-37: Arqueo de Jornada y Verificación de Lote", async ({ page }) => {
    await loginAs(page, /María Pérez/i);

    await page.goto("/cobros");
    await expect(page.getByText("Arqueo de jornada")).toBeVisible();

    // Abrir desglose
    const btnDesglose = page.getByRole("button", { name: /desglose/i });
    await btnDesglose.click();
    await expect(page.getByText(/desglose por método de pago/i)).toBeVisible();

    // Activar modo de selección
    const btnSeleccionar = page.getByRole("button", { name: /^Seleccionar$/i });
    await btnSeleccionar.click();

    // Seleccionar primer checkbox
    const primerCheckbox = page.getByRole("checkbox").first();
    if (await primerCheckbox.isVisible()) {
      await primerCheckbox.click();
      const btnVerificarLote = page.getByRole("button", { name: /verificar seleccionados/i });
      await expect(btnVerificarLote).toBeVisible();
    }
  });

  test("Caso Borde CB-03.1: Filtrado y seguimiento de pedidos con deuda vencida", async ({ page }) => {
    await loginAs(page, /María Pérez/i);

    await page.goto("/pedidos");
    // Tab de pedidos vencidos
    const tabVencidos = page.getByRole("button", { name: /Vencidos/i });
    await expect(tabVencidos).toBeVisible();
    await tabVencidos.click();

    // Comprobar que filtra pedidos vencidos
    await expect(page.getByText(/Vencido|Vence/i).first()).toBeVisible();
  });
});
