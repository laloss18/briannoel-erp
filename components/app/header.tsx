"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeft, Menu } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { BrandIcon } from "@/components/ui/brand-icon";
import { Button } from "@/components/ui/button";
import { CapsuleToggle } from "@/components/ui/capsule-toggle";
import { useSession } from "@/lib/session/session-provider";
import { useCurrencyRef } from "@/lib/hooks/use-currency-ref";
import { getRouteTitle, resolveBackRoute } from "@/lib/utils/navigation";
import { OfflineBadge } from "./offline-badge";
import { MobileDrawerNav } from "./mobile-drawer-nav";

const MAIN_MODULE_ROUTES = [
  "/",
  "/pedidos",
  "/cobros",
  "/clientes",
  "/kpis",
  "/stock",
  "/flujo-efectivo",
  "/nominas",
  "/productos",
  "/zonas",
  "/usuarios",
  "/ajustes",
  "/perfil",
];

export function AppHeader() {
  const { user } = useSession();
  const { currencyRef, changeCurrencyRef } = useCurrencyRef();
  const pathname = usePathname();
  const router = useRouter();

  const [drawerOpen, setDrawerOpen] = useState(false);

  const canGoBack = !MAIN_MODULE_ROUTES.includes(pathname);
  const routeTitle = getRouteTitle(pathname);

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-border/75 bg-background/90 backdrop-blur-md pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex h-13 sm:h-14 w-full max-w-7xl items-center justify-between gap-2 px-3 sm:px-5 lg:px-8">
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
            {canGoBack ? (
              <>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => router.push(resolveBackRoute(pathname))}
                  aria-label="Volver a la vista anterior"
                  className="relative h-9 w-9 min-h-0 min-w-0 p-0 rounded-xl border-border/80 bg-surface text-foreground shadow-none hover:bg-surface-hover hover:border-border-strong shrink-0 after:absolute after:-inset-1 after:content-['']"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden />
                </Button>
                <span className="text-sm font-semibold tracking-tight text-foreground truncate">
                  {routeTitle}
                </span>
              </>
            ) : (
              <>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setDrawerOpen(true)}
                  aria-label="Abrir menú de navegación"
                  className="relative h-9 w-9 min-h-0 min-w-0 p-0 rounded-xl border-border/80 bg-surface text-foreground shadow-none hover:bg-surface-hover hover:border-border-strong lg:hidden shrink-0 after:absolute after:-inset-1 after:content-['']"
                >
                  <Menu className="h-4.5 w-4.5" aria-hidden />
                </Button>
                <Link
                  href="/"
                  aria-label="Inicio — Briannoel"
                  className="relative flex items-center gap-2 lg:hidden shrink-0 py-1 after:absolute after:-inset-1 after:content-['']"
                >
                  <BrandIcon size="sm" className="h-7 w-7 sm:h-8 sm:w-8" />
                  <span className="sr-only sm:not-sr-only text-sm font-bold tracking-tight text-foreground">
                    Briannoel
                  </span>
                </Link>
                <span
                  data-testid="header-route-title"
                  className="hidden lg:inline-block text-sm font-semibold tracking-tight text-foreground truncate"
                >
                  {routeTitle}
                </span>
              </>
            )}
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <CapsuleToggle
              size="xs"
              ariaLabel="Moneda de referencia"
              options={[
                {
                  value: "USD",
                  label: (
                    <>
                      <span>$</span>
                      {" "}
                      <span className="sr-only sm:not-sr-only">USD</span>
                    </>
                  ),
                },
                {
                  value: "EUR",
                  label: (
                    <>
                      <span>€</span>
                      {" "}
                      <span className="sr-only sm:not-sr-only">EUR</span>
                    </>
                  ),
                },
              ]}
              value={currencyRef}
              onChange={(val) => changeCurrencyRef(val as "USD" | "EUR")}
              className="shrink-0 min-h-8 p-0.5 [&>button]:min-h-7 [&>button]:h-7 [&>button]:px-2 sm:[&>button]:px-2.5 [&>button]:py-0 [&>button]:text-xs [&>button]:leading-none"
            />

            <OfflineBadge />
            {user ? (
              <Link
                href="/perfil"
                aria-label={`Perfil de ${user.name}`}
                className="relative flex h-8 w-8 sm:h-8.5 sm:w-8.5 items-center justify-center rounded-full ring-1 ring-border/75 hover:ring-primary/50 transition-all active:scale-95 shrink-0 after:absolute after:-inset-1.5 after:content-['']"
              >
                <Avatar nombre={user.name} size="sm" className="h-8 w-8 sm:h-8.5 sm:w-8.5" />
              </Link>
            ) : null}
          </div>
        </div>
      </header>
      <MobileDrawerNav open={drawerOpen} onClose={() => setDrawerOpen(false)} />
    </>
  );
}
