"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronRight,
  LogOut,
  MapPin,
  PackageOpen,
  Settings,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { ROLE_LABELS } from "@/lib/labels";
import type { AppRoute } from "@/lib/navigation";
import { useSession } from "@/lib/session/session-provider";
import type { Role } from "@/types";

interface ItemMenu {
  href: AppRoute;
  label: string;
  icon: LucideIcon;
  roles?: readonly Role[];
}

const ITEMS: ItemMenu[] = [
  { href: "/mas/perfil", label: "Mi perfil", icon: UserRound },
  { href: "/stock", label: "Stock del vehículo", icon: PackageOpen, roles: ["supervisor", "admin", "owner"] },
  { href: "/mas/zonas", label: "Gestión de zonas", icon: MapPin, roles: ["supervisor", "admin", "owner"] },
  { href: "/mas/ajustes", label: "Ajustes", icon: Settings },
];

export default function MasPage() {
  const { user, signOut } = useSession();
  const router = useRouter();

  if (!user) return null;

  const items = ITEMS.filter((item) => !item.roles || item.roles.includes(user.role));

  function cerrarSesion() {
    signOut();
    router.replace("/login");
  }

  return (
    <div className="flex flex-col gap-5 max-w-2xl mx-auto">
      <PageHeader title="Más" />

      <Link href="/mas/perfil" className="block group">
        <Card className="flex items-center justify-between gap-3 p-4 transition-all group-hover:border-primary/40 group-hover:shadow-card">
          <div className="flex items-center gap-3 min-w-0">
            <Avatar nombre={user.name} size="lg" />
            <div className="flex flex-col min-w-0">
              <p className="truncate text-base font-bold text-foreground">{user.name}</p>
              <p className="text-sm text-muted">{ROLE_LABELS[user.role]}</p>
              <p className="text-xs text-muted">{user.phone}</p>
            </div>
          </div>
          <ChevronRight className="h-5 w-5 shrink-0 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-primary" aria-hidden />
        </Card>
      </Link>

      <nav className="overflow-hidden rounded-[var(--radius-card)] bg-surface shadow-card">
        <ul className="divide-y divide-border/60">
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <li key={item.label}>
                <Link
                  href={item.href}
                  className="flex min-h-14 items-center gap-3 px-4 py-2 text-base text-foreground hover:bg-surface-muted"
                >
                  <Icon className="h-5 w-5 text-muted" aria-hidden />
                  <span className="flex-1 font-medium">{item.label}</span>
                  <ChevronRight className="h-5 w-5 text-muted" aria-hidden />
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <Button variant="danger" size="lg" fullWidth onClick={cerrarSesion}>
        <LogOut className="h-5 w-5" aria-hidden />
        Cerrar sesión
      </Button>
    </div>
  );
}
