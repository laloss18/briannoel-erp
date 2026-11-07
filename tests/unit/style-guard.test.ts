import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const AUDITED_FILES = [
  "components/orders/order-card.tsx",
  "components/customers/customer-card.tsx",
  "components/payments/payment-card.tsx",
  "components/payments/receipt-modal.tsx",
  "components/ui/status-banner.tsx",
  "components/ui/id-chip.tsx",
  "components/ui/contact-actions.tsx",
  "app/(app)/page.tsx",
  "app/(app)/stock/page.tsx",
];

describe("Style and typography floor audit (min >= 12px)", () => {
  it.each(AUDITED_FILES)(
    "file %s respects the typography floor without arbitrary sizes below 12px",
    (relPath) => {
      const fullPath = resolve(process.cwd(), relPath);
      const content = readFileSync(fullPath, "utf-8");
      const match = content.match(/text-\[(9|10|11)px\]/g);
      expect(
        match,
        `Found sub-12px font sizes (${match?.join(", ")}) in ${relPath}`,
      ).toBeNull();
    },
  );
});
