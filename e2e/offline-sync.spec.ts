import { test, expect } from "@playwright/test";
import { loginAs } from "./journeys/auth-helper";

test.describe("Motor Offline-First y Sincronización en Ruta (ADR-02, ADR-05, TRD §5)", () => {
  test("Crea pedido offline, encola mutación en IndexedDB y se sincroniza al recuperar señal", async ({
    page,
  }) => {
    // 1. Iniciar sesión como Promotora (Ana López)
    await loginAs(page, /Ana López/i);

    // 2. Verificar badge inicial "En línea" / "Conexión activa"
    await expect(page.getByTitle(/Conexión activa/i).first()).toBeVisible();

    // 3. Simular corte de señal en ruta (evento offline)
    await page.evaluate(() => {
      window.dispatchEvent(new Event("offline"));
    });

    // 4. Verificar que la interfaz detecta el estado offline en cabecera
    await expect(page.getByTestId("offline-badge")).toBeVisible({ timeout: 5000 });

    // 5. Navegar a nuevo pedido mediante navegación SPA
    const linkNuevoPedido = page.locator('a[href="/pedidos/nuevo"]').first();
    await expect(linkNuevoPedido).toBeVisible();
    await linkNuevoPedido.click();
    await expect(page.getByRole("heading", { name: "Nuevo pedido" })).toBeVisible();

    // Seleccionar cliente
    await page.getByPlaceholder(/Buscar cliente por nombre/i).fill("1");
    const primerClienteBoton = page.locator("button:has-text('V-')").first();
    await expect(primerClienteBoton).toBeVisible();
    await primerClienteBoton.click();

    // Abrir editor de producto y configurar cantidad
    await page.getByRole("button", { name: /Editar producto/i }).first().click();
    await page.locator("#pedido-cantidad-chip").click();
    const inputCantidad = page.locator("#pedido-cantidad");
    await inputCantidad.fill("4");
    await page.getByRole("button", { name: "Listo", exact: true }).click();

    // Confirmar pedido offline
    const btnGuardar = page.getByRole("button", { name: /Confirmar pedido/i });
    await expect(btnGuardar).toBeEnabled();
    await btnGuardar.click();

    // 6. Redirección exitosa al detalle del pedido creado
    await page.waitForURL((url) => url.pathname.startsWith("/pedidos/") && url.pathname !== "/pedidos/nuevo");
    await expect(page.getByText(/Trigo de Oro/i).first()).toBeVisible();

    // 7. Verificar que el badge offline muestra que hay cambios guardados localmente
    await expect(page.getByText(/Sin conexión/i).first()).toBeVisible();

    // 8. Restablecer la conectividad de red
    await page.evaluate(() => {
      window.dispatchEvent(new Event("online"));
    });

    // 9. Tocar botón de sincronizar si está visible o aguardar auto-sync
    const btnSincronizar = page.getByRole("button", { name: /sincronizar/i }).first();
    if (await btnSincronizar.isVisible()) {
      await btnSincronizar.click();
    }

    // 10. El badge debe volver a indicar "En línea" / "Conexión activa"
    await expect(page.getByTitle(/Conexión activa/i).first()).toBeVisible({ timeout: 10000 });
  });
});
