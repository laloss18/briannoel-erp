"use client";

import type { ReactNode } from "react";
import { ConnectivityProvider } from "@/lib/connectivity/connectivity-provider";
import { SessionProvider } from "@/lib/session/session-provider";

export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <ConnectivityProvider>
      <SessionProvider>{children}</SessionProvider>
    </ConnectivityProvider>
  );
}
