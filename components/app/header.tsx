"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { useSession } from "@/lib/session/session-provider";
import { OfflineBadge } from "./offline-badge";

const RAICES = ["/", "/clientes", "/pedidos", "/cobros", "/kpis", "/mas"];

export function AppHeader() {
  const { user } = useSession();
  const pathname = usePathname();
  const router = useRouter();

  const esRaiz = RAICES.includes(pathname);
  const puedeVolver = !esRaiz;

  return (
    <header className="sticky top-0 z-30 bg-background/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between gap-2 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-1">
          {puedeVolver ? (
            <button
              type="button"
              onClick={() => router.back()}
              aria-label="Volver a la vista anterior"
              className="-ml-2 flex h-11 w-11 items-center justify-center rounded-full text-foreground transition-colors hover:bg-surface"
            >
              <ArrowLeft className="h-5 w-5" aria-hidden />
            </button>
          ) : null}
          <Link href="/" className="flex items-center gap-2 md:hidden">
            <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-primary text-sm font-bold text-primary-foreground shadow-soft">
              BN
            </span>
            <span className="text-base font-bold tracking-[-0.02em] text-foreground">Briannoel</span>
          </Link>
        </div>
        <div className="flex items-center gap-2">
          <OfflineBadge />
          {user ? (
            <Link
              href="/mas/perfil"
              aria-label={`Perfil de ${user.name}`}
              className="rounded-full"
            >
              <Avatar nombre={user.name} size="sm" />
            </Link>
          ) : null}
        </div>
      </div>
    </header>
  );
}
