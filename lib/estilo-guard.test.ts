import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const ARCHIVOS_RENOVADOS = [
  "components/pedidos/pedido-card.tsx",
  "components/clientes/cliente-card.tsx",
  "components/cobros/cobro-card.tsx",
  "components/cobros/comprobante-modal.tsx",
  "components/ui/status-banner.tsx",
  "components/ui/id-chip.tsx",
  "components/ui/contact-actions.tsx",
  "app/(app)/page.tsx",
  "app/(app)/stock/page.tsx",
];

describe("Auditoría de estilo y tipografía (piso >= 12px)", () => {
  it.each(ARCHIVOS_RENOVADOS)(
    "archivo %s respeta el piso tipográfico sin tamaños arbitrarios menores a 12px",
    (relPath) => {
      const fullPath = resolve(process.cwd(), relPath);
      const contenido = readFileSync(fullPath, "utf-8");
      const match = contenido.match(/text-\[(9|10|11)px\]/g);
      expect(
        match,
        `Se encontraron tamaños tipográficos sub-12px (${match?.join(", ")}) en ${relPath}`,
      ).toBeNull();
    },
  );
});
