"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeft, Menu } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { CapsuleToggle } from "@/components/ui/capsule-toggle";
import { useSession } from "@/lib/session/session-provider";
import { useCurrencyRef } from "@/lib/hooks/use-currency-ref";
import { resolveBackRoute } from "@/lib/utils/navigation";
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

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-border/80 bg-background/90 backdrop-blur-md pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex h-14 sm:h-15 w-full max-w-7xl items-center justify-between gap-2 px-3.5 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2 min-w-0 shrink-0">
            {canGoBack ? (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => router.push(resolveBackRoute(pathname))}
                aria-label="Volver a la vista anterior"
                className="min-h-[44px] min-w-[44px] h-11 w-11 p-0 rounded-xl border-border bg-surface text-foreground shadow-none hover:bg-surface-hover hover:border-border-strong shrink-0 -ml-1"
              >
                <ArrowLeft className="h-5 w-5" aria-hidden />
              </Button>
            ) : (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setDrawerOpen(true)}
                aria-label="Abrir menú de navegación"
                className="min-h-[44px] min-w-[44px] h-11 w-11 p-0 rounded-xl border-border bg-surface text-foreground shadow-none hover:bg-surface-hover hover:border-border-strong lg:hidden shrink-0 -ml-1"
              >
                <Menu className="h-5 w-5" aria-hidden />
              </Button>
            )}
            <Link
              href="/"
              className="flex min-h-[44px] min-w-[44px] items-center justify-center sm:justify-start gap-2 lg:hidden shrink-0 py-1"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-xs font-bold text-primary-foreground">
                BN
              </span>
              <span className="hidden sm:inline text-sm sm:text-base font-bold tracking-tight text-foreground">
                Briannoel
              </span>
            </Link>
          </div>

          <div className="flex items-center gap-2 min-w-0 shrink-0">
            <CapsuleToggle
              size="sm"
              options={[
                { value: "USD", label: "$ USD" },
                { value: "EUR", label: "€ EUR" },
              ]}
              value={currencyRef}
              onChange={(val) => changeCurrencyRef(val as "USD" | "EUR")}
              className="shrink-0 p-0.5 [&>button]:min-h-8 [&>button]:h-8 [&>button]:px-2.5 [&>button]:py-0 [&>button]:text-xs [&>button]:leading-none"
            />

            <OfflineBadge />
            {user ? (
              <Link
                href="/perfil"
                aria-label={`Perfil de ${user.name}`}
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full ring-1 ring-border/80 transition-transform active:scale-95 shrink-0"
              >
                <Avatar nombre={user.name} size="sm" />
              </Link>
            ) : null}
          </div>
        </div>
      </header>
      <MobileDrawerNav open={drawerOpen} onClose={() => setDrawerOpen(false)} />
    </>
  );
}
