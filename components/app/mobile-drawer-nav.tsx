"use client";

import { useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useBodyScrollLock } from "@/lib/hooks/use-body-scroll-lock";
import { LogOut, X } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ROLE_LABELS } from "@/lib/utils/labels";
import { getNavGroupsForRole } from "@/lib/utils/navigation";
import { useSession } from "@/lib/session/session-provider";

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

  useBodyScrollLock(open, onClose);

  if (!open || !user || !mounted) return null;

  const handleSignOut = () => {
    onClose();
    signOut();
    router.replace("/login");
  };

  const content = (
    <div
      className="fixed inset-0 z-[60] flex lg:hidden animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-label="Menú de Navegación Principal"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-foreground/60 backdrop-blur-xs transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Drawer Container */}
      <div className="relative flex w-[84%] max-w-xs flex-col bg-surface shadow-float animate-in slide-in-from-left duration-250 ease-out border-r border-border">
        {/* Header / Brand */}
        <div className="flex h-15 items-center justify-between px-4 border-b border-border bg-surface-muted/30 shrink-0">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-primary text-xs font-bold text-primary-foreground">
              BN
            </span>
            <div className="flex flex-col">
              <span className="text-sm font-bold tracking-tight text-foreground leading-tight">
                Briannoel
              </span>
              <span className="text-xs font-semibold text-muted tracking-wider uppercase">
                ERP Móvil
              </span>
            </div>
          </div>

          <Button
            variant="ghost"
            size="sm"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] h-11 w-11 p-0 rounded-xl text-muted hover:bg-surface-muted hover:text-foreground"
            aria-label="Cerrar menú"
          >
            <X className="h-5 w-5" aria-hidden />
          </Button>
        </div>

        {/* Navigation Links Scrollable List grouped by purpose */}
        <div className="flex-1 overflow-y-auto px-3 py-3 space-y-4">
          {getNavGroupsForRole(user.role).map((group) => {
            const visibleItems = group.items;

            return (
              <div key={group.title} className="space-y-1">
                <p className="px-2.5 text-xs font-bold uppercase tracking-wider text-subtle">
                  {group.title}
                </p>
                <div className="space-y-0.5">
                  {visibleItems.map((item) => {
                    const isActive =
                      item.href === "/"
                        ? pathname === "/"
                        : pathname === item.href || pathname.startsWith(`${item.href}/`);
                    const Icon = item.icon;

                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={onClose}
                        className={`flex min-h-[44px] items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                          isActive
                            ? "bg-primary text-primary-foreground font-bold"
                            : "text-foreground/80 hover:bg-surface-hover hover:text-foreground active:scale-[0.99]"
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
        <div className="p-3 border-t border-border bg-surface-muted/30 flex flex-col gap-2 shrink-0">
          <Link
            href="/perfil"
            onClick={onClose}
            className="flex min-h-[48px] items-center gap-2.5 p-2.5 rounded-xl bg-surface border border-border hover:bg-surface-hover hover:border-primary/40 transition-colors cursor-pointer"
            title="Ver mi perfil"
          >
            <Avatar nombre={user.name} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-foreground truncate leading-tight">
                {user.name}
              </p>
              <div className="flex items-center gap-1.5 mt-0.5">
                <Badge tone="primary" size="sm">
                  {ROLE_LABELS[user.role]}
                </Badge>
                {user.phone && (
                  <span className="text-xs text-muted truncate tabular-nums">
                    {user.phone}
                  </span>
                )}
              </div>
            </div>
          </Link>

          <Button
            variant="ghost"
            size="sm"
            fullWidth
            onClick={handleSignOut}
            className="min-h-[44px] rounded-xl text-danger hover:bg-danger-soft hover:text-danger"
          >
            <LogOut className="h-4 w-4" aria-hidden />
            <span>Cerrar Sesión</span>
          </Button>
        </div>
      </div>
    </div>
  );

  return createPortal(content, document.body);
}
