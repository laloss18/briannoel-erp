"use client";

import Link from "next/link";
import { WifiOff, RefreshCw } from "lucide-react";

export default function OfflineFallbackPage() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-[var(--bg-canvas)] px-4 py-8">
      <div className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-center shadow-sm">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[var(--bg-muted)] text-[var(--text-secondary)]">
          <WifiOff className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="text-lg font-semibold text-[var(--text-primary)]">
          Sin conexión a internet
        </h1>
        <p className="mt-2 text-sm text-[var(--text-secondary)]">
          Esta vista aún no está guardada en el dispositivo. Verifica tu señal móvil o Wi-Fi y vuelve
          a intentarlo. Tus operaciones pendientes siguen protegidas localmente.
        </p>
        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[var(--brand-primary)] px-4 py-2.5 text-sm font-medium text-white hover:opacity-95"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Reintentar
          </button>
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-muted)]"
          >
            Ir al inicio
          </Link>
        </div>
      </div>
    </main>
  );
}
