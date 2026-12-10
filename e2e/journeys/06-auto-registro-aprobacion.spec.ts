import { test, expect } from "@playwright/test";
import { loginAs } from "./auth-helper";

test.describe("Journey 06: Auto-registro desde la app y aprobación administrativa", () => {
  test("Solicitar acceso en /registro, ver aviso en Dashboard y aprobar/rechazar en /usuarios", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });

    // 1. Limpiar sesión e ir a /login -> /registro
    await page.goto("/login");
    await page.evaluate(() => localStorage.removeItem("briannoel.session.user"));
    await page.goto("/login");

    const registerLink = page.getByRole("link", { name: /Solicitar acceso/i });
    await expect(registerLink).toBeVisible();
    await registerLink.click();
    await page.waitForURL("**/registro");

    // 2. Enviar primera solicitud (para aprobar)
    await page.getByLabel("Nombre completo").fill("Pedro Solicitante");
    await page.getByLabel("Correo electrónico").fill("pedro.solicitante@briannoel.com");
    await page.getByLabel("Teléfono móvil").fill("0422-5559988");
    await page.getByLabel("Contraseña", { exact: true }).fill("ClaveSegura123");
    await page.getByLabel("Confirmar contraseña").fill("ClaveSegura123");
    await page.getByRole("button", { name: /Enviar solicitud de acceso/i }).click();

    await expect(page.getByText(/Solicitud enviada/i)).toBeVisible();
    await expect(page.getByText(/pedro\.solicitante@briannoel\.com/i).first()).toBeVisible();

    // 3. Verificar que en /login NO aparece como perfil seleccionable mientras está pendiente
    await page.getByRole("link", { name: /Volver a iniciar sesión/i }).click();
    await page.waitForURL("**/login");
    await expect(page.getByRole("button", { name: /Pedro Solicitante/i })).toHaveCount(0);

    // 4. Iniciar sesión como Dueño y verificar aviso en el Dashboard
    await loginAs(page, /Dueño/i);
    await expect(
      page.getByText(/Hay 1 solicitud de registro pendiente de aprobación/i),
    ).toBeVisible();

    // 5. Navegar a /usuarios?estado=pendiente desde el banner del Dashboard
    await page.getByRole("link", { name: /Revisar en Usuarios/i }).click();
    await page.waitForURL("**/usuarios?estado=pendiente");
    await expect(page.getByText("Pedro Solicitante")).toBeVisible();

    // 6. Aprobar solicitud asignando rol Cobrador
    await page.getByRole("button", { name: "Acciones para Pedro Solicitante" }).click();
    await page.getByRole("menuitem", { name: /Aprobar solicitud/i }).click();
    await page.getByLabel("Rol asignado").selectOption("cobrador");
    await page.getByRole("button", { name: /Aprobar y activar/i }).click();

    // Ya no quedan solicitudes pendientes
    await expect(page.getByText(/Sin solicitudes pendientes/i)).toBeVisible();

    // 7. Cambiar a pestaña Activos y verificar que Pedro figura como Cobrador Activo
    await page.getByRole("button", { name: /^Activos/i }).click();
    await expect(page.getByText("Pedro Solicitante")).toBeVisible();
  });
});
