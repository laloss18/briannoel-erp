"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeft, Menu } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { CapsuleToggle } from "@/components/ui/capsule-toggle";
import { useSession } from "@/lib/session/session-provider";
import { useCurrencyRef } from "@/lib/hooks/use-currency-ref";
import { computeBackRoute } from "@/lib/utils/navigation";
import { OfflineBadge } from "./offline-badge";
import { MobileDrawerNav } from "./mobile-drawer-nav";

const MAIN_MODULE_ROUTES = [
  "/",
  "/pedidos",
  "/cobros",
  "/clientes",
  "/kpis",
  "/stock",
  "/mas",
  "/mas/flujo-efectivo",
  "/mas/nominas",
  "/mas/productos",
  "/mas/zonas",
  "/mas/ajustes",
  "/mas/perfil",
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
      <header className="sticky top-0 z-30 bg-background/85 backdrop-blur-xl border-b border-border/40">
        <div className="mx-auto flex h-14 sm:h-16 w-full max-w-7xl items-center justify-between gap-1.5 sm:gap-2 px-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-1.5 min-w-0 shrink-0">
            {/* Mobile Navigation Trigger: Hamburger on main views, Back button on forms/subscreens */}
            {canGoBack ? (
              <button
                type="button"
                onClick={() => router.push(computeBackRoute(pathname))}
                aria-label="Volver a la vista anterior"
                className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl text-foreground hover:bg-surface transition-colors cursor-pointer shrink-0 -ml-1"
              >
                <ArrowLeft className="h-5 w-5" aria-hidden />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                aria-label="Abrir menú de navegación"
                className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl text-foreground hover:bg-surface transition-colors cursor-pointer md:hidden -ml-1"
              >
                <Menu className="h-5 w-5" aria-hidden />
              </button>
            )}
            <Link href="/" className="flex items-center gap-2 md:hidden shrink-0">
              <span className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-xl sm:rounded-2xl bg-primary text-xs sm:text-sm font-bold text-primary-foreground shadow-soft">
                BN
              </span>
              <span className="hidden xs:inline text-sm sm:text-base font-bold tracking-tight text-foreground">
                Briannoel
              </span>
            </Link>
          </div>
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 shrink-0">
          <CapsuleToggle
            size="sm"
            options={[
              { value: "USD", label: "$ USD" },
              { value: "EUR", label: "€ EUR" },
            ]}
            value={currencyRef}
            onChange={(val) => changeCurrencyRef(val as "USD" | "EUR")}
            className="shrink-0"
          />

          <OfflineBadge />
          {user ? (
            <Link
              href="/mas/perfil"
              aria-label={`Perfil de ${user.name}`}
              className="rounded-full shrink-0"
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
