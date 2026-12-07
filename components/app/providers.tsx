"use client";

import type { ReactNode } from "react";
import { ConnectivityProvider } from "@/lib/connectivity/connectivity-provider";
import { SessionProvider } from "@/lib/session/session-provider";
import { SyncProvider } from "@/lib/sync/sync-context";
import { SyncConflictToast } from "@/components/ui/sync-conflict-toast";
import { ToastContainer } from "@/components/ui/toast";

export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <ConnectivityProvider>
      <SyncProvider>
        <SessionProvider>
          {children}
          <SyncConflictToast />
          <ToastContainer />
        </SessionProvider>
      </SyncProvider>
    </ConnectivityProvider>
  );
}
