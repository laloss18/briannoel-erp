"use client";

import { useState } from "react";
import { Check, Download, RefreshCw, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";

type UpdateStatus =
  | "idle"
  | "checking"
  | "up_to_date"
  | "available"
  | "updating"
  | "clearing"
  | "unsupported"
  | "error";

export function AppUpdateCard() {
  const [status, setStatus] = useState<UpdateStatus>("idle");
  const [message, setMessage] = useState<string | null>(null);
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(null);

  async function waitForInstalledWorker(
    registration: ServiceWorkerRegistration,
    timeoutMs = 6000,
  ): Promise<ServiceWorker | null> {
    if (registration.waiting) {
      return registration.waiting;
    }

    const installing = registration.installing;
    if (!installing) {
      return null;
    }

    return new Promise((resolve) => {
      const timer = window.setTimeout(() => {
        installing.removeEventListener("statechange", onStateChange);
        resolve(registration.waiting);
      }, timeoutMs);

      const onStateChange = () => {
        if (installing.state === "installed") {
          window.clearTimeout(timer);
          installing.removeEventListener("statechange", onStateChange);
          resolve(navigator.serviceWorker.controller ? installing : null);
        } else if (installing.state === "redundant") {
          window.clearTimeout(timer);
          installing.removeEventListener("statechange", onStateChange);
          resolve(null);
        }
      };

      installing.addEventListener("statechange", onStateChange);
    });
  }

  async function handleCheckUpdates() {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
      setStatus("unsupported");
      setMessage("Este navegador no soporta actualizaciones de PWA.");
      return;
    }

    setStatus("checking");
    setMessage(null);

    try {
      const registration = await navigator.serviceWorker.getRegistration();
      if (!registration) {
        setStatus("up_to_date");
        setMessage("No hay un Service Worker activo en este modo. Recarga la página si es necesario.");
        return;
      }

      if (registration.waiting && navigator.serviceWorker.controller) {
        setWaitingWorker(registration.waiting);
        setStatus("available");
        setMessage("Hay una nueva versión lista para instalar.");
        return;
      }

      await registration.update();
      const nextWorker = await waitForInstalledWorker(registration);

      if (nextWorker) {
        setWaitingWorker(nextWorker);
        setStatus("available");
        setMessage("Hay una nueva versión lista para instalar.");
      } else {
        setWaitingWorker(null);
        setStatus("up_to_date");
        setMessage("Ya tienes la última versión instalada.");
      }
    } catch {
      setStatus("error");
      setMessage("No se pudo comprobar actualizaciones. Verifica tu conexión a internet.");
    }
  }

  function handleApplyUpdate() {
    if (!waitingWorker) {
      window.location.reload();
      return;
    }
    setStatus("updating");
    setMessage("Aplicando actualización…");
    waitingWorker.postMessage({ type: "SKIP_WAITING" });
  }

  async function handleClearVisualCache() {
    setStatus("clearing");
    setMessage(null);

    try {
      if ("caches" in window) {
        const keys = await window.caches.keys();
        await Promise.all(keys.map((key) => window.caches.delete(key)));
      }
      if ("serviceWorker" in navigator) {
        const registration = await navigator.serviceWorker.getRegistration();
        await registration?.update();
      }
      window.location.reload();
    } catch {
      setStatus("error");
      setMessage("No se pudo limpiar la caché visual. Intenta recargar la app.");
    }
  }

  const isBusy = status === "checking" || status === "updating" || status === "clearing";

  return (
    <Card className="flex flex-col gap-3.5 p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
            <Download className="h-4.5 w-4.5" aria-hidden />
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-bold text-foreground">Actualización de la app</h3>
              {status === "available" ? (
                <Badge tone="warning" size="sm">
                  Nueva versión
                </Badge>
              ) : status === "up_to_date" ? (
                <Badge tone="success" size="sm">
                  Al día
                </Badge>
              ) : null}
            </div>
            <p className="text-xs text-muted mt-0.5">
              Actualiza la PWA sin desinstalarla. Tus datos pendientes guardados en este dispositivo
              se conservan.
            </p>
          </div>
        </div>
      </div>

      {message ? (
        <p
          className={`flex items-center gap-1.5 text-xs font-medium ${
            status === "error"
              ? "text-danger"
              : status === "up_to_date"
                ? "text-success"
                : status === "available"
                  ? "text-warning"
                  : "text-muted"
          }`}
        >
          {status === "up_to_date" ? <Check className="h-3.5 w-3.5 shrink-0" aria-hidden /> : null}
          {message}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-border/50">
        {status === "available" ? (
          <Button
            type="button"
            variant="primary"
            size="sm"
            disabled={isBusy}
            onClick={handleApplyUpdate}
            className="min-h-[44px] text-xs font-bold gap-1.5"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden />
            Actualizar
          </Button>
        ) : (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={isBusy}
            onClick={() => void handleCheckUpdates()}
            className="min-h-[44px] text-xs font-bold gap-1.5"
          >
            {status === "checking" ? (
              <Spinner className="h-3.5 w-3.5" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" aria-hidden />
            )}
            {status === "checking" ? "Buscando…" : "Buscar actualizaciones"}
          </Button>
        )}

        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={isBusy}
          onClick={() => void handleClearVisualCache()}
          className="min-h-[44px] text-xs font-semibold gap-1.5 text-muted hover:text-foreground"
        >
          {status === "clearing" ? (
            <Spinner className="h-3.5 w-3.5" />
          ) : (
            <Trash2 className="h-3.5 w-3.5" aria-hidden />
          )}
          Limpiar caché
        </Button>
      </div>
    </Card>
  );
}
