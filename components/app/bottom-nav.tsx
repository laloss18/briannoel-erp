"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";
import { navForRole } from "@/lib/navigation";
import { useSession } from "@/lib/session/session-provider";

export function BottomNav() {
  const { user } = useSession();
  const pathname = usePathname();

  if (!user) return null;
  const items = navForRole(user.role);

  return (
    <nav
      aria-label="Principal"
      className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 md:hidden"
    >
      <ul className="mx-auto flex w-full max-w-md items-stretch gap-1 rounded-2xl border border-border/80 bg-surface/95 p-1.5 shadow-float backdrop-blur-xl">
        {items.map((item) => {
          const active =
            item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <li key={item.href} className="flex-1">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[11px] font-semibold transition-[transform,background-color,color] duration-160 ease-out active:scale-95",
                  active
                    ? "bg-primary-soft text-primary font-bold border border-primary/20 shadow-2xs"
                    : "text-muted hover:text-foreground active:bg-surface-muted",
                )}
              >
                <Icon className={cn("h-5 w-5 transition-transform duration-160", active && "scale-110")} aria-hidden />
                <span className="truncate max-w-[56px] text-center">{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
