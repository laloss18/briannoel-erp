import { test } from "@playwright/test";
import fs from "node:fs";

// TEMPORAL (T0): capturas de referencia antes de la renovación. Se elimina en T10.
const OUT = "C:/Users/Luis/.gemini/antigravity/brain/38a48d7d-bc35-4556-9355-381ec93ac3dc/scratch/baseline";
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

test("baseline UX", async ({ browser }) => {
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
      await ctx.close();
    }
  }
});
