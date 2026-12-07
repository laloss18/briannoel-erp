import { test } from "@playwright/test";
import fs from "fs";
import path from "path";

const VIEWPORTS = [
  { name: "mobile", width: 390, height: 844 },
  { name: "tablet", width: 768, height: 1024 },
  { name: "desktop", width: 1280, height: 800 },
];

const ROUTES = [
  { name: "00-inicio", path: "/" },
  { name: "01-pedidos", path: "/pedidos" },
  { name: "02-pedidos-nuevo", path: "/pedidos/nuevo" },
  { name: "03-cobros", path: "/cobros" },
  { name: "04-clientes", path: "/clientes" },
  { name: "05-clientes-nuevo", path: "/clientes/nuevo" },
  { name: "06-stock", path: "/stock" },
  { name: "07-kpis", path: "/kpis" },
  { name: "08-mas", path: "/mas" },
  { name: "09-flujo-efectivo", path: "/mas/flujo-efectivo" },
  { name: "10-nominas", path: "/mas/nominas" },
  { name: "11-ajustes", path: "/mas/ajustes" },
  { name: "12-zonas", path: "/mas/zonas" },
  { name: "13-productos", path: "/mas/productos" },
];

test.describe("Auditoría Visual Multi-Viewport (Móvil, Tablet, Desktop)", () => {
  for (const vp of VIEWPORTS) {
    test.describe(`Viewport: ${vp.name} (${vp.width}x${vp.height})`, () => {
      test(`Capturar todas las vistas en ${vp.name}`, async ({ page }) => {
        await page.setViewportSize({ width: vp.width, height: vp.height });

        // Autenticar como Dueño (María Pérez)
        await page.goto("/login");
        await page.getByRole("button", { name: /María Pérez/i }).click();
        await page.waitForTimeout(500);

        const outDir = path.join(process.cwd(), "tests", "visual-snapshots", vp.name);
        if (!fs.existsSync(outDir)) {
          fs.mkdirSync(outDir, { recursive: true });
        }

        for (const route of ROUTES) {
          await page.goto(route.path);
          await page.waitForLoadState("domcontentloaded");
          await page.waitForTimeout(600); // Esperar que animaciones y datos mock asienten

          const screenshotPath = path.join(outDir, `${route.name}.png`);
          await page.screenshot({ path: screenshotPath, fullPage: false });
        }
      });
    });
  }
});
