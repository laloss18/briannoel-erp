import { test, expect } from "@playwright/test";
import { resetAppState } from "../support/test-helpers";

test.describe("Vista y Componentes: Más & Configuración (/mas, perfil, ajustes, productos, zonas)", () => {
  test.beforeEach(async ({ page }) => {
    await resetAppState(page, { role: "owner", tasaBcv: 36.5, viewport: "mobile" });
  });

  test("Menú principal /mas con enlaces a módulos de gestión y perfil de usuario", async ({ page }) => {
    await page.goto("/mas");
    await expect(page.getByRole("heading", { name: "Más", exact: true })).toBeVisible();

    await expect(page.getByText(/Mi perfil/i).first()).toBeVisible();
    await expect(page.getByText(/Catálogo de productos/i)).toBeVisible();
    await expect(page.getByText(/Gestión de zonas/i)).toBeVisible();
    await expect(page.getByText(/Ajustes/i).first()).toBeVisible();
  });

  test("Vista /mas/perfil con detalles del usuario autenticado", async ({ page }) => {
    await page.goto("/mas/perfil");
    await expect(page.getByRole("heading", { name: /Mi perfil|Perfil/i })).toBeVisible();
    await expect(page.getByRole("main").getByText(/María Pérez/i)).toBeVisible();
    await expect(page.getByRole("main").getByText(/Dueño/i).first()).toBeVisible();
  });

  test("Vista /mas/ajustes con umbral residual (ADR-38) y creación de usuario", async ({ page }) => {
    await page.goto("/mas/ajustes");
    await expect(page.getByRole("heading", { name: "Ajustes", exact: true })).toBeVisible();

    // Sección de umbral de cierre residual
    await expect(page.getByLabel(/Umbral máximo de condonación/i)).toBeVisible();
    await expect(page.getByRole("button", { name: /Guardar umbral/i })).toBeVisible();

    // Botón de nuevo usuario para admin/owner
    const nuevoUsuarioBtn = page.getByRole("button", { name: /Nuevo usuario|\+ Usuario/i }).first();
    if (await nuevoUsuarioBtn.isVisible()) {
      await nuevoUsuarioBtn.click();
      await expect(page.getByRole("dialog")).toBeVisible();
      await page.keyboard.press("Escape");
    }
  });

  test("Vista /mas/productos con catálogo del producto único", async ({ page }) => {
    await page.goto("/mas/productos");
    await expect(page.getByRole("heading", { name: /Productos|Catálogo/i })).toBeVisible();
    await expect(page.getByText(/Galletas Trigo de Oro 90g/i)).toBeVisible();
  });

  test("Vista /mas/zonas con lista de zonas comerciales y municipios", async ({ page }) => {
    await page.goto("/mas/zonas");
    await expect(page.getByRole("heading", { name: /Zonas/i })).toBeVisible();
    await expect(page.getByText(/zonas registradas/i)).toBeVisible();
    await expect(page.getByRole("listitem").first()).toBeVisible();
  });

  test("Cierre de sesión redirige a /login limpiando credenciales", async ({ page }) => {
    await page.goto("/mas");
    const logoutBtn = page.getByRole("button", { name: /Cerrar sesión/i });
    await expect(logoutBtn).toBeVisible();
    await logoutBtn.click();

    await page.waitForURL((url) => url.pathname.includes("/login"));
    await expect(page.getByRole("heading", { name: /Briannoel ERP/i })).toBeVisible();
  });
});
