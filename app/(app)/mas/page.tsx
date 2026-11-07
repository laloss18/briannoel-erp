"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronRight,
  Coins,
  Landmark,
  LogOut,
  MapPin,
  Package,
  PackageOpen,
  Settings,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { ROLE_LABELS } from "@/lib/utils/labels";
import type { AppRoute } from "@/lib/utils/navigation";
import { useSession } from "@/lib/session/session-provider";
import { cn } from "@/lib/utils/cn";
import type { Role } from "@/types";

interface MenuItem {
  href: AppRoute;
  label: string;
  icon: LucideIcon;
  iconBg: string;
  roles?: readonly Role[];
}

const MENU_ITEMS: MenuItem[] = [
  { href: "/mas/perfil", label: "Mi perfil", icon: UserRound, iconBg: "bg-blue-500/10 text-blue-600 dark:text-blue-400" },
  { href: "/mas/flujo-efectivo", label: "Flujo de efectivo", icon: Landmark, iconBg: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400", roles: ["supervisor", "admin", "owner"] },
  { href: "/mas/nominas", label: "Nóminas e incentivos", icon: Coins, iconBg: "bg-amber-500/10 text-amber-600 dark:text-amber-400", roles: ["supervisor", "admin", "owner"] },
  { href: "/stock", label: "Stock del vehículo", icon: PackageOpen, iconBg: "bg-primary/10 text-primary", roles: ["supervisor", "admin", "owner"] },
  { href: "/mas/productos", label: "Catálogo de productos", icon: Package, iconBg: "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400", roles: ["admin", "owner"] },
  { href: "/mas/zonas", label: "Gestión de zonas", icon: MapPin, iconBg: "bg-violet-500/10 text-violet-600 dark:text-violet-400", roles: ["supervisor", "admin", "owner"] },
  { href: "/mas/ajustes", label: "Ajustes", icon: Settings, iconBg: "bg-slate-500/10 text-slate-600 dark:text-slate-400" },
];

export default function MasPage() {
  const { user, signOut } = useSession();
  const router = useRouter();

  if (!user) return null;

  const visibleItems = MENU_ITEMS.filter((item) => !item.roles || item.roles.includes(user.role));

  function handleSignOut() {
    signOut();
    router.replace("/login");
  }

  return (
    <div className="flex flex-col gap-5 max-w-2xl mx-auto">
      <PageHeader title="Más" subtitle="Ajustes y herramientas operativas" />

      <Link href="/mas/perfil" className="block group">
        <Card className="flex items-center justify-between gap-3 p-4 rounded-2xl border border-border/80 bg-surface shadow-card transition-all group-hover:border-primary/40 group-hover:shadow-float active:scale-[0.99]">
          <div className="flex items-center gap-3.5 min-w-0">
            <Avatar nombre={user.name} size="lg" className="border-2 border-primary/20 shadow-2xs" />
            <div className="flex flex-col min-w-0">
              <p className="truncate text-base font-extrabold text-foreground group-hover:text-primary transition-colors">
                {user.name}
              </p>
              <p className="text-xs font-bold text-primary uppercase tracking-wider">
                {ROLE_LABELS[user.role]}
              </p>
              <p className="text-xs text-muted font-mono">{user.phone}</p>
            </div>
          </div>
          <ChevronRight className="h-5 w-5 shrink-0 text-muted transition-transform group-hover:translate-x-1 group-hover:text-primary" aria-hidden />
        </Card>
      </Link>

      <nav className="overflow-hidden rounded-2xl bg-surface border border-border/80 shadow-card">
        <ul className="divide-y divide-border/50">
          {visibleItems.map((item) => {
            const Icon = item.icon;
            return (
              <li key={item.label}>
                <Link
                  href={item.href}
                  className="group flex min-h-[56px] items-center gap-3 px-4 py-2.5 text-sm font-semibold text-foreground hover:bg-surface-muted/60 active:scale-[0.99] transition-all"
                >
                  <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-transform group-hover:scale-105", item.iconBg)}>
                    <Icon className="h-4.5 w-4.5" aria-hidden />
                  </span>
                  <span className="flex-1 font-bold text-foreground tracking-tight group-hover:text-primary transition-colors">
                    {item.label}
                  </span>
                  <ChevronRight className="h-4.5 w-4.5 text-muted transition-transform group-hover:translate-x-1 group-hover:text-primary" aria-hidden />
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <Button variant="danger" size="lg" fullWidth onClick={handleSignOut} className="rounded-2xl shadow-card">
        <LogOut className="h-5 w-5 mr-1" aria-hidden />
        Cerrar sesión
      </Button>
    </div>
  );
}
