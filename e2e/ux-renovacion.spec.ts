import { test, expect } from "@playwright/test";
import fs from "node:fs";

const OUT = "C:/Users/Luis/.gemini/antigravity/brain/38a48d7d-bc35-4556-9355-381ec93ac3dc/scratch/after";
const ROLES = [
  { slug: "owner", nombre: /María Pérez/i },
  { slug: "supervisor", nombre: /José García/i },
  { slug: "cobrador", nombre: /Luis Hernández/i },
  { slug: "promotor", nombre: /Ana López/i },
];
const RUTAS = ["/", "/pedidos", "/clientes", "/cobros", "/stock"];
const VIEWPORTS = [
  { slug: "m", width: 375, height: 812 },
  { slug: "d", width: 1280, height: 800 },
];

test("renovacion UX - capturas y validaciones de alto impacto", async ({ browser }) => {
  test.setTimeout(240_000);
  fs.mkdirSync(OUT, { recursive: true });

  for (const rol of ROLES) {
    for (const vp of VIEWPORTS) {
      const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
      const page = await ctx.newPage();
      await page.goto("/login");
      await page.getByRole("button", { name: rol.nombre }).click();
      await page.waitForURL("**/");

      for (const ruta of RUTAS) {
        await page.goto(ruta);
        await page.waitForTimeout(700);
        const nombre = ruta === "/" ? "inicio" : ruta.slice(1);
        await page.screenshot({ path: `${OUT}/${rol.slug}-${vp.slug}-${nombre}.png`, fullPage: false });
      }

      // Validaciones funcionales clave sobre vista móvil
      if (rol.slug === "owner" && vp.slug === "m") {
        // 1. Home: tasa del día
        await page.goto("/");
        await expect(page.getByText(/tasa del día/i)).toBeVisible();

        // 2. Pedidos: presets rápidos de ruta
        await page.goto("/pedidos");
        await expect(page.getByRole("button", { name: /^Todos$/ })).toBeVisible();
        await expect(page.getByRole("button", { name: /Por entregar/i })).toBeVisible();
        await expect(page.getByRole("button", { name: /Vencidos/i })).toBeVisible();

        // 3. Clientes: acciones de contacto 1-tap
        await page.goto("/clientes");
        await expect(page.getByRole("link", { name: /Llamar/i }).first()).toBeVisible();
        await expect(page.getByRole("link", { name: /WhatsApp/i }).first()).toBeVisible();

        // 4. Cobros: botón comprobante y modal
        await page.goto("/cobros");
        const btnComprobante = page.getByRole("button", { name: /comprobante/i }).first();
        if (await btnComprobante.isVisible()) {
          await btnComprobante.click();
          await expect(page.getByText(/comprobante de cobro/i).first()).toBeVisible();
          await page.getByRole("button", { name: /cerrar/i }).first().click();
        }

        // 5. Ajustes: precios de venta de productos
        await page.goto("/mas/ajustes");
        await expect(page.getByText(/precios de venta de productos/i)).toBeVisible();
        await expect(page.getByLabel(/precio a crédito/i)).toBeVisible();
        await expect(page.getByLabel(/precio a contado/i)).toBeVisible();
      }

      await ctx.close();
    }
  }
});
