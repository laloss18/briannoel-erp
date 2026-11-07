"use client";

import { useEffect } from "react";

export function ServiceWorkerRegister() {
  useEffect(() => {
    if (
      typeof window !== "undefined" &&
      "serviceWorker" in navigator &&
      process.env.NODE_ENV === "production"
    ) {
      navigator.serviceWorker
        .register("/sw.js", { scope: "/" })
        .then((reg) => {
          console.log("[PWA] Service Worker registrado exitosamente con ámbito:", reg.scope);
        })
        .catch((err) => {
          console.warn("[PWA] Error registrando Service Worker:", err);
        });
    }
  }, []);

  return null;
}
