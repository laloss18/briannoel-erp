"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils/cn";
import { warmUpDataCache } from "@/lib/data";
import { getNavigationItemsForRole } from "@/lib/utils/navigation";
import { ROLE_LABELS } from "@/lib/utils/labels";
import { Avatar } from "@/components/ui/avatar";
import { useSession } from "@/lib/session/session-provider";

export function SideNav() {
  const { user } = useSession();
  const pathname = usePathname();

  useEffect(() => {
    if (user) {
      warmUpDataCache();
    }
  }, [user]);

  if (!user) return null;
  const items = getNavigationItemsForRole(user.role);

  return (
    <aside className="fixed top-0 left-0 bottom-0 z-30 hidden h-dvh w-64 shrink-0 flex-col border-r border-border bg-surface md:flex">
      <Link href="/" className="flex items-center gap-3 px-5 py-5 shrink-0">
        <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-primary text-sm font-bold text-primary-foreground shadow-soft">
          BN
        </span>
        <div className="flex flex-col">
          <span className="text-base font-bold tracking-[-0.02em] text-foreground">Briannoel</span>
          <span className="text-[11px] font-medium text-muted">Distribución & Cobranza</span>
        </div>
      </Link>

      <nav className="flex-1 overflow-y-auto px-3 py-2">
        <ul className="flex flex-col gap-1.5">
          {items.map((item) => {
            const active =
              item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  prefetch
                  onMouseEnter={warmUpDataCache}
                  onFocus={warmUpDataCache}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex min-h-12 items-center gap-3.5 rounded-xl px-3.5 text-[15px] font-medium transition-colors duration-200",
                    active
                      ? "bg-primary-soft text-primary font-semibold shadow-xs"
                      : "text-muted hover:bg-surface-muted hover:text-foreground",
                  )}
                >
                  <Icon className="h-5 w-5 shrink-0" aria-hidden />
                  <span>{item.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="shrink-0 border-t border-border/60 p-3">
        <Link
          href="/mas/perfil"
          className="flex items-center gap-3 rounded-2xl bg-surface-muted/70 p-3 transition-colors hover:bg-surface-muted"
        >
          <Avatar nombre={user.name} size="sm" />
          <div className="flex min-w-0 flex-col">
            <span className="truncate text-sm font-semibold text-foreground">{user.name}</span>
            <span className="truncate text-xs text-muted">{ROLE_LABELS[user.role]}</span>
          </div>
        </Link>
      </div>
    </aside>
  );
}
