"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils/cn";
import { warmUpDataCache } from "@/lib/data";
import { getNavGroupsForRole } from "@/lib/utils/navigation";
import { ROLE_LABELS } from "@/lib/utils/labels";
import { Avatar } from "@/components/ui/avatar";
import { useSession } from "@/lib/session/session-provider";

export function SideNav() {
  const { user } = useSession();
  const pathname = usePathname();

  useEffect(() => {
    if (user) {
      warmUpDataCache(user.role);
    }
  }, [user]);

  if (!user) return null;
  const groups = getNavGroupsForRole(user.role);

  return (
    <aside className="fixed top-0 left-0 bottom-0 z-30 hidden h-dvh w-64 shrink-0 flex-col border-r border-border/90 bg-surface lg:flex">
      <Link
        href="/"
        className="flex items-center gap-3 border-b border-border/60 px-5 py-4 shrink-0 transition-opacity hover:opacity-90"
      >
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-sm font-bold text-primary-foreground shadow-soft">
          BN
        </span>
        <div className="flex flex-col">
          <span className="text-base font-bold tracking-[-0.02em] text-foreground">
            Briannoel
          </span>
          <span className="text-xs font-medium text-muted">
            Distribución & Cobranza
          </span>
        </div>
      </Link>

      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-4">
        {groups.map((group) => (
          <div key={group.title} className="space-y-1">
            <div className="px-3 pb-1 text-xs font-bold uppercase tracking-wider text-subtle">
              {group.title}
            </div>
            <ul className="flex flex-col gap-0.5">
              {group.items.map((item) => {
                const active =
                  item.href === "/"
                    ? pathname === "/"
                    : pathname === item.href || pathname.startsWith(`${item.href}/`);
                const Icon = item.icon;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      prefetch
                      onMouseEnter={() => warmUpDataCache(user.role)}
                      onFocus={() => warmUpDataCache(user.role)}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex min-h-11 items-center gap-3 rounded-xl px-3.5 text-sm font-medium transition-colors duration-150",
                        active
                          ? "bg-primary-soft text-primary font-semibold border border-primary-border"
                          : "text-muted hover:bg-surface-hover hover:text-foreground",
                      )}
                    >
                      <Icon
                        className={cn(
                          "h-4.5 w-4.5 shrink-0",
                          active ? "text-primary" : "text-subtle",
                        )}
                        aria-hidden
                      />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="shrink-0 border-t border-border/70 p-3">
        <Link
          href="/perfil"
          className="flex min-h-[48px] items-center gap-3 rounded-xl border border-border bg-surface-muted/50 p-2.5 transition-colors hover:bg-surface-hover hover:border-primary/40"
        >
          <Avatar nombre={user.name} size="sm" />
          <div className="flex min-w-0 flex-col">
            <span className="truncate text-sm font-semibold text-foreground">
              {user.name}
            </span>
            <span className="truncate text-xs font-medium text-muted">
              {ROLE_LABELS[user.role]}
            </span>
          </div>
        </Link>
      </div>
    </aside>
  );
}
