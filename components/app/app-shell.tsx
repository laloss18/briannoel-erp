"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { LoadingScreen } from "@/components/ui/spinner";
import { ResponsiveContainer } from "@/components/ui/responsive-container";
import { useSession } from "@/lib/session/session-provider";
import { AppHeader } from "./header";
import { FloatingActionButton } from "./floating-action-button";
import { SideNav } from "./side-nav";

export function AppShell({ children }: { children: ReactNode }) {
  const { user, ready } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (ready && !user) {
      router.replace("/login");
    }
  }, [ready, user, router]);

  if (!ready || !user) {
    return <LoadingScreen label="Preparando la aplicación…" />;
  }

  return (
    <div className="flex min-h-dvh overflow-x-hidden">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[70] focus:rounded-xl focus:bg-primary focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-white focus:shadow-float"
      >
        Saltar al contenido principal
      </a>
      <SideNav />
      <div className="flex min-h-dvh min-w-0 flex-1 flex-col lg:pl-64">
        <AppHeader />
        <main id="main-content" tabIndex={-1} className="w-full min-w-0 flex-1 outline-none">
          <ResponsiveContainer className="pb-40 sm:pb-32 lg:pb-12 pt-4 sm:pt-5">
            {children}
          </ResponsiveContainer>
        </main>
        <FloatingActionButton />
      </div>
    </div>
  );
}
