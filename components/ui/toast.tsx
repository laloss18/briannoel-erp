"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, X } from "lucide-react";

interface ToastMessage {
  id: string;
  message: string;
}

export function showToast(message: string, durationMs = 2500) {
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent("app-toast", { detail: { message, durationMs } }),
    );
  }
}

export function ToastContainer() {
  const [toast, setToast] = useState<ToastMessage | null>(null);

  useEffect(() => {
    let timer: NodeJS.Timeout;

    const handleToast = (e: Event) => {
      const customEvent = e as CustomEvent<{ message: string; durationMs?: number }>;
      const { message, durationMs = 2500 } = customEvent.detail;
      const id = Math.random().toString(36).slice(2);
      setToast({ id, message });

      clearTimeout(timer);
      timer = setTimeout(() => {
        setToast((current) => (current?.id === id ? null : current));
      }, durationMs);
    };

    window.addEventListener("app-toast", handleToast);
    return () => {
      window.removeEventListener("app-toast", handleToast);
      clearTimeout(timer);
    };
  }, []);

  if (!toast) return null;

  return (
    <aside
      role="status"
      aria-live="polite"
      className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 max-w-sm w-[calc(100%-2rem)] sm:w-auto px-4 py-2.5 rounded-2xl bg-foreground text-background shadow-xl flex items-center gap-2.5 animate-in fade-in slide-in-from-bottom-3 duration-180 pointer-events-auto"
    >
      <CheckCircle2 className="h-4 w-4 text-success-border shrink-0" aria-hidden="true" />
      <span className="text-xs font-semibold tracking-wide flex-1">
        {toast.message}
      </span>
      <button
        type="button"
        onClick={() => setToast(null)}
        className="h-6 w-6 flex items-center justify-center rounded-lg text-background/70 hover:text-background shrink-0 -mr-1 cursor-pointer"
        aria-label="Cerrar notificación"
      >
        <X className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </aside>
  );
}
