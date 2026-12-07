import type { Page } from "@playwright/test";
import type { Role } from "@/types";

export interface ResetAppOptions {
  role?: Role;
  name?: string;
  tasaBcv?: number;
  viewport?: "mobile" | "desktop";
}

export const ROLE_ACCOUNTS: Record<Role, { name: string; role: Role }> = {
  promotor: { name: "Ana López", role: "promotor" },
  supervisor: { name: "José García", role: "supervisor" },
  cobrador: { name: "Luis Hernández", role: "cobrador" },
  almacen: { name: "Roberto Almacén", role: "almacen" },
  admin: { name: "Carlos Rodríguez", role: "admin" },
  owner: { name: "María Pérez", role: "owner" },
};

export async function setDeviceMode(page: Page, mode: "mobile" | "desktop" = "mobile") {
  if (mode === "mobile") {
    await page.setViewportSize({ width: 390, height: 844 });
  } else {
    await page.setViewportSize({ width: 1280, height: 720 });
  }
}

export async function resetAppState(page: Page, options: ResetAppOptions = {}) {
  const {
    role = "owner",
    name,
    tasaBcv = 36.5,
    viewport = "mobile",
  } = options;

  await setDeviceMode(page, viewport);

  // Navigate to login or root to ensure origin context exists
  await page.goto("/login");

  // Clean and set deterministic client storage
  await page.evaluate(
    async ({ tasa }) => {
      try {
        localStorage.removeItem("briannoel.session.user");
        localStorage.setItem("briannoel.tasa_bcv", String(tasa));
        localStorage.setItem("briannoel.exchange_rate_usd", String(tasa));
        localStorage.setItem("briannoel.ref_currency", "USD");

        // Invocar reseteo atómico de IndexedDB si está disponible
        const win = window as unknown as { __briannoel_reset_db?: () => Promise<void> };
        if (typeof win.__briannoel_reset_db === "function") {
          await win.__briannoel_reset_db();
        }
      } catch {
        // Ignore evaluation errors
      }
    },
    { tasa: tasaBcv }
  );

  // Reload login to read freshly cleared state
  await page.goto("/login");

  // Select profile button
  const account = ROLE_ACCOUNTS[role];
  const targetName = name ?? account.name;
  const profileButton = page.getByRole("button", { name: new RegExp(targetName, "i") });
  await profileButton.click();
  await page.waitForURL((url) => !url.pathname.includes("/login"), { timeout: 10_000 });
}

export async function simulateNetwork(page: Page, state: "online" | "offline") {
  await page.context().setOffline(state === "offline");
}
