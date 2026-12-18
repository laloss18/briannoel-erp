import Link from "next/link";
import { Compass } from "lucide-react";

export default function NotFoundPage() {
  return (
    <main className="flex min-h-[70dvh] items-center justify-center px-4 py-10">
      <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-6 text-center shadow-card">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-surface-muted text-muted">
          <Compass className="h-6 w-6" aria-hidden />
        </div>
        <h1 className="text-lg font-bold text-foreground">Página no encontrada</h1>
        <p className="mt-2 text-sm text-muted">
          La ruta solicitada no existe o fue movida. Si necesitas ayuda, escribe a
          soporte@briannoel.com.
        </p>
        <div className="mt-6 flex justify-center">
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:opacity-95"
          >
            Volver al panel principal
          </Link>
        </div>
      </div>
    </main>
  );
}
