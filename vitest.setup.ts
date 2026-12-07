import "@testing-library/jest-dom/vitest";
import { vi } from "vitest";

// Mock determinista y sincrónico para next/navigation en tests unitarios
vi.mock("next/navigation", () => {
  const push = vi.fn();
  const replace = vi.fn();
  const prefetch = vi.fn();
  const back = vi.fn();
  const forward = vi.fn();
  const refresh = vi.fn();
  return {
    useRouter: vi.fn(() => ({
      push,
      replace,
      prefetch,
      back,
      forward,
      refresh,
    })),
    usePathname: vi.fn(() => "/"),
    useSearchParams: vi.fn(() => new URLSearchParams()),
  };
});

// Mock determinista y sincrónico para useCurrencyRef en tests unitarios de componentes
vi.mock("@/lib/hooks/use-currency-ref", () => ({
  useCurrencyRef: () => ({
    currencyRef: "USD",
    monedaRef: "USD",
    rates: { usd: 42.5, eur: 46.2 },
    tasas: { usd: 42.5, eur: 46.2 },
    changeCurrencyRef: vi.fn(),
    cambiarMonedaRef: vi.fn(),
    formatRef: (amount: number, maxFractionDigits = 2) =>
      `$${new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: maxFractionDigits }).format(Number(amount || 0))}`,
    formatearRef: (amount: number, maxFractionDigits = 2) =>
      `$${new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: maxFractionDigits }).format(Number(amount || 0))}`,
    formatVesEquivalent: (amount: number) => `Bs. ${(Number(amount || 0) * 42.5).toFixed(2)}`,
    formatearVesEquivalente: (amount: number) => `Bs. ${(Number(amount || 0) * 42.5).toFixed(2)}`,
    formatWithEquivalent: (amount: number) => ({
      principal: `$${Number(amount || 0).toFixed(2)}`,
      ves: `Bs. ${(Number(amount || 0) * 42.5).toFixed(2)}`,
    }),
    formatearConEquivalente: (amount: number) => ({
      principal: `$${Number(amount || 0).toFixed(2)}`,
      ves: `Bs. ${(Number(amount || 0) * 42.5).toFixed(2)}`,
    }),
    convertRef: (amount: number) => Number(amount || 0),
    convertirRef: (amount: number) => Number(amount || 0),
  }),
}));
