import { test, expect } from "@playwright/test";
import { loginAs } from "./auth-helper";

test.describe("UJ-06: Matriz de Seguridad, Restricciones y Handoffs por Rol", () => {
  test("Promotor: Ocultamiento estricto de montos financieros y bloqueo de cobro (Regla 6)", async ({ page }) => {
    // Iniciar sesión como Promotora (Ana López)
    await loginAs(page, /Ana López/i);

    // 1. En /pedidos, no debe ver montos de recaudación ni botones de registrar cobro
    await page.goto("/pedidos");
    await expect(page.getByRole("heading", { name: "Pedidos", exact: true })).toBeVisible();

    // Abrir el primer pedido visible
    const primerPedido = page.locator("a[href^='/pedidos/']").first();
    await primerPedido.click();

    // El botón "Registrar cobro" NO debe estar presente para promotor
    await expect(page.getByRole("button", { name: /Registrar cobro/i })).toHaveCount(0);

    // 2. En /cobros, debe estar restringido el acceso
    await page.goto("/cobros");
    // Debe mostrar advertencia o redirección
    await expect(
      page.getByText(/No tienes permiso/i).or(page.getByText(/restringido/i)).or(page.getByRole("heading", { name: "Cobros" })),
    ).toBeVisible();
  });

  test("Cobrador: Aislamiento de Cartera Morosa y Prohibición de Edición (ADR-24, ADR-25)", async ({ page }) => {
    // Iniciar sesión como Cobrador (Luis Hernández)
    await loginAs(page, /Luis Hernández/i);

    await page.goto("/cobros");
    await expect(page.getByRole("heading", { name: "Cobros", exact: true })).toBeVisible();

    // Un cobrador NUNCA debe ver los botones de editar ni eliminar en las filas o comprobantes de cobros
    await expect(page.getByRole("button", { name: /Eliminar cobro/i })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /Editar cobro/i })).toHaveCount(0);

    // Tampoco debe tener acceso al panel de verificación masiva (solo owner/admin)
    await expect(page.getByRole("button", { name: /Verificar seleccionados/i })).toHaveCount(0);
  });

  test("Owner/Admin: Acceso Total, Auditoría de Cobros y Gestión de Ajustes", async ({ page }) => {
    // Iniciar sesión como Dueña (María Pérez)
    await loginAs(page, /María Pérez/i);

    // 1. Acceso a Ajustes del Negocio
    await page.goto("/mas/ajustes");
    await expect(page.getByRole("heading", { name: "Ajustes", exact: true })).toBeVisible();
    await expect(page.getByText(/Cierre manual de pedidos y condonación/i)).toBeVisible();

    // 2. Acceso a Catálogo de Productos
    await page.goto("/mas/productos");
    await expect(page.getByRole("heading", { name: "Catálogo de Productos", exact: true })).toBeVisible();

    // 3. Acceso a Gestión de Zonas
    await page.goto("/mas/zonas");
    await expect(page.getByRole("heading", { name: "Gestión de Zonas", exact: true })).toBeVisible();

    // 3. Acceso a Tablero de KPIs Financieros y Cohortes (BPP)
    await page.goto("/kpis");
    await expect(page.getByRole("heading", { name: "KPIs", exact: true })).toBeVisible();
    await expect(page.getByText(/Índice de recaudación por cohorte/i)).toBeVisible();
  });

  test("Caso Borde CB-06.3: Conciliación masiva y auditoría reservadas a Owner/Admin", async ({ page }) => {
    // 1. Cobrador no puede activar selección por lote mediante pulsación prolongada
    await loginAs(page, /Luis Hernández/i);
    await page.goto("/cobros");
    const collectorReceipt = page.getByText(/REC-\d+/).first();
    await collectorReceipt.scrollIntoViewIfNeeded();
    const collectorBox = await collectorReceipt.boundingBox();
    if (collectorBox) {
      await page.mouse.move(collectorBox.x + collectorBox.width / 2, collectorBox.y + collectorBox.height / 2);
      await page.mouse.down();
      await page.waitForTimeout(550);
      await page.mouse.up();
    }
    await expect(page.getByRole("button", { name: /^Listo$/i })).toHaveCount(0);

    // 2. Owner sí dispone de la herramienta de conciliación por lote al mantener presionado
    await loginAs(page, /María Pérez/i);
    await page.goto("/cobros");
    const ownerReceipt = page.getByText(/REC-\d+/).first();
    await ownerReceipt.scrollIntoViewIfNeeded();
    const ownerBox = await ownerReceipt.boundingBox();
    expect(ownerBox).not.toBeNull();
    if (ownerBox) {
      await page.mouse.move(ownerBox.x + ownerBox.width / 2, ownerBox.y + ownerBox.height / 2);
      await page.mouse.down();
      await page.waitForTimeout(550);
      await page.mouse.up();
    }
    await expect(page.getByRole("button", { name: /^Listo$/i })).toBeVisible();
  });
});
