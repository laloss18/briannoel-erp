"use client";

import { useEffect, useState } from "react";
import { RefreshCw, X } from "lucide-react";

const UPDATE_CHECK_INTERVAL_MS = 30 * 60 * 1000;

export function ServiceWorkerRegister() {
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(null);

  useEffect(() => {
    if (
      typeof window === "undefined" ||
      !("serviceWorker" in navigator) ||
      process.env.NODE_ENV !== "production"
    ) {
      return;
    }

    let isReloading = false;
    let registration: ServiceWorkerRegistration | null = null;
    let active = true;
    let lastCheckAt = Date.now();

    const handleControllerChange = () => {
      if (isReloading) return;
      isReloading = true;
      window.location.reload();
    };

    const triggerUpdateCheck = (force = false) => {
      if (!registration || !navigator.onLine) return;
      const now = Date.now();
      if (!force && now - lastCheckAt < 60_000) return;
      lastCheckAt = now;
      registration.update().catch(() => {
        // Silent: offline or transient network error
      });
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        triggerUpdateCheck();
      }
    };

    const handleOnline = () => {
      triggerUpdateCheck(true);
    };

    navigator.serviceWorker.addEventListener("controllerchange", handleControllerChange);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("online", handleOnline);

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        triggerUpdateCheck();
      }
    }, UPDATE_CHECK_INTERVAL_MS);

    navigator.serviceWorker
      .register("/sw.js", { scope: "/" })
      .then((reg) => {
        if (!active) return;
        registration = reg;

        if (reg.waiting && navigator.serviceWorker.controller) {
          setWaitingWorker(reg.waiting);
        }

        reg.addEventListener("updatefound", () => {
          const installing = reg.installing;
          if (!installing) return;
          installing.addEventListener("statechange", () => {
            if (
              installing.state === "installed" &&
              navigator.serviceWorker.controller &&
              active
            ) {
              setWaitingWorker(installing);
            }
          });
        });
      })
      .catch(() => {
        // Silent in production: SW registration can fail on non-HTTPS LAN or restricted contexts
      });

    return () => {
      active = false;
      window.clearInterval(intervalId);
      navigator.serviceWorker.removeEventListener("controllerchange", handleControllerChange);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("online", handleOnline);
    };
  }, []);

  if (!waitingWorker) {
    return null;
  }

  const handleApplyUpdate = () => {
    waitingWorker.postMessage({ type: "SKIP_WAITING" });
  };

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-1/2 z-50 flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 items-center justify-between gap-3 rounded-2xl border border-border bg-surface px-4 py-3 shadow-float"
    >
      <p className="text-sm text-foreground">
        Hay una nueva versión disponible. Guarda tus cambios antes de actualizar.
      </p>
      <div className="flex shrink-0 items-center gap-1.5">
        <button
          type="button"
          onClick={handleApplyUpdate}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-95 cursor-pointer"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          Actualizar
        </button>
        <button
          type="button"
          onClick={() => setWaitingWorker(null)}
          aria-label="Posponer actualización"
          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-muted hover:bg-surface-muted hover:text-foreground cursor-pointer"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
