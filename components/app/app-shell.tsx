"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { LoadingScreen } from "@/components/ui/spinner";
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
      <SideNav />
      <div className="flex min-h-dvh min-w-0 flex-1 flex-col md:pl-64">
        <AppHeader />
        <main className="mx-auto w-full max-w-7xl min-w-0 flex-1 px-4 pb-36 sm:pb-32 md:pb-12 pt-5 sm:px-6 md:px-8">
          {children}
        </main>
        <FloatingActionButton />
      </div>
    </div>
  );
}
