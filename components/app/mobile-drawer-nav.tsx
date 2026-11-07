"use client";

import { useEffect, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  Coins,
  Home,
  Landmark,
  LogOut,
  MapPin,
  Package,
  PackageOpen,
  Settings,
  Users,
  Wallet,
  X,
  type LucideIcon,
} from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { ROLE_LABELS } from "@/lib/utils/labels";
import { useSession } from "@/lib/session/session-provider";
import type { Role } from "@/types";

interface DrawerItem {
  href: string;
  label: string;
  icon: LucideIcon;
  roles?: readonly Role[];
}

interface DrawerGroup {
  title: string;
  items: DrawerItem[];
}

const DRAWER_GROUPS: DrawerGroup[] = [
  {
    title: "Operaciones de Ruta",
    items: [
      { href: "/", label: "Inicio", icon: Home },
      { href: "/pedidos", label: "Pedidos", icon: Package },
      { href: "/clientes", label: "Clientes", icon: Users },
      { href: "/cobros", label: "Cobros y Caja", icon: Wallet, roles: ["supervisor", "cobrador", "admin", "owner"] },
    ],
  },
  {
    title: "Tesorería & Logística",
    items: [
      { href: "/mas/flujo-efectivo", label: "Flujo de Efectivo", icon: Landmark, roles: ["supervisor", "admin", "owner"] },
      { href: "/mas/nominas", label: "Nóminas e Incentivos", icon: Coins, roles: ["supervisor", "admin", "owner"] },
      { href: "/stock", label: "Stock del Vehículo", icon: PackageOpen, roles: ["supervisor", "admin", "owner"] },
    ],
  },
  {
    title: "Gestión & Catálogos",
    items: [
      { href: "/kpis", label: "Indicadores (KPIs)", icon: BarChart3 },
      { href: "/mas/productos", label: "Catálogo de Productos", icon: Package, roles: ["admin", "owner"] },
      { href: "/mas/zonas", label: "Gestión de Zonas", icon: MapPin, roles: ["supervisor", "admin", "owner"] },
    ],
  },
  {
    title: "Sistema",
    items: [
      { href: "/mas/ajustes", label: "Ajustes", icon: Settings },
    ],
  },
];

export interface MobileDrawerNavProps {
  open: boolean;
  onClose: () => void;
}

const emptySubscribe = () => () => {};

export function MobileDrawerNav({ open, onClose }: MobileDrawerNavProps) {
  const { user, signOut } = useSession();
  const pathname = usePathname();
  const router = useRouter();
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  // Close drawer on escape key
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  // Lock background scroll when open
  useEffect(() => {
    if (open) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  if (!open || !user || !mounted) return null;

  const handleSignOut = () => {
    onClose();
    signOut();
    router.replace("/login");
  };

  const content = (
    <div
      className="fixed inset-0 z-[60] flex md:hidden animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-label="Menú de Navegación Principal"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Drawer Container */}
      <div className="relative flex w-[84%] max-w-xs flex-col bg-surface shadow-2xl animate-in slide-in-from-left duration-250 ease-out border-r border-border/70">
        {/* Header / Brand */}
        <div className="flex h-15 items-center justify-between px-4 border-b border-border/60 bg-surface-muted/30 shrink-0">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8.5 w-8.5 items-center justify-center rounded-2xl bg-primary text-xs font-bold text-primary-foreground shadow-soft">
              BN
            </span>
            <div className="flex flex-col">
              <span className="text-sm font-extrabold tracking-tight text-foreground leading-tight">
                Briannoel
              </span>
              <span className="text-[9px] font-semibold text-muted tracking-wider uppercase">
                ERP Móvil
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex h-8.5 w-8.5 items-center justify-center rounded-xl text-muted hover:bg-surface-muted hover:text-foreground cursor-pointer transition-colors"
            aria-label="Cerrar menú"
          >
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>

        {/* Navigation Links Scrollable List grouped by purpose */}
        <div className="flex-1 overflow-y-auto px-3 py-3 space-y-4">
          {DRAWER_GROUPS.map((group) => {
            const visibleItems = group.items.filter(
              (item) => !item.roles || item.roles.includes(user.role),
            );
            if (visibleItems.length === 0) return null;

            return (
              <div key={group.title} className="space-y-1">
                <p className="px-2.5 text-[10px] font-extrabold uppercase tracking-wider text-muted/80">
                  {group.title}
                </p>
                <div className="space-y-0.5">
                  {visibleItems.map((item) => {
                    const isActive =
                      item.href === "/"
                        ? pathname === "/"
                        : pathname === item.href || (item.href !== "/" && pathname.startsWith(item.href));
                    const Icon = item.icon;

                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={onClose}
                        className={`flex items-center gap-3 rounded-xl px-2.5 py-2 text-xs font-semibold transition-all cursor-pointer ${
                          isActive
                            ? "bg-primary text-primary-foreground font-bold shadow-soft"
                            : "text-foreground/80 hover:bg-surface-muted hover:text-foreground active:scale-[0.99]"
                        }`}
                      >
                        <Icon
                          className={`h-4 w-4 shrink-0 ${
                            isActive ? "text-primary-foreground" : "text-muted"
                          }`}
                          aria-hidden
                        />
                        <span className="truncate">{item.label}</span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer / User Profile Snippet & Logout (at the very bottom) */}
        <div className="p-3 border-t border-border/60 bg-surface-muted/30 flex flex-col gap-2 shrink-0">
          <Link
            href="/mas/perfil"
            onClick={onClose}
            className="flex items-center gap-2.5 p-2 rounded-xl bg-surface/80 border border-border/60 hover:bg-surface hover:border-primary/40 transition-all cursor-pointer shadow-2xs"
            title="Ver mi perfil"
          >
            <Avatar nombre={user.name} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-foreground truncate leading-tight">
                {user.name}
              </p>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="inline-flex items-center px-1.5 py-0.2 rounded-md bg-primary/10 text-[9px] font-extrabold text-primary">
                  {ROLE_LABELS[user.role]}
                </span>
                {user.phone && (
                  <span className="text-[10px] text-muted truncate">
                    {user.phone}
                  </span>
                )}
              </div>
            </div>
          </Link>

          <button
            type="button"
            onClick={handleSignOut}
            className="flex w-full items-center justify-center gap-2 rounded-xl py-2 px-3 text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
          >
            <LogOut className="h-4 w-4" aria-hidden />
            <span>Cerrar Sesión</span>
          </button>
        </div>
      </div>
    </div>
  );

  return createPortal(content, document.body);
}
