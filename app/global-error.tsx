"use client";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="es">
      <body className="flex min-h-dvh items-center justify-center bg-[#f7f6f2] px-4 py-10 text-[#18181b]">
        <main className="w-full max-w-md rounded-2xl border border-[#e4e4e7] bg-white p-6 text-center shadow-sm">
          <h1 className="text-lg font-bold">Error de aplicación</h1>
          <p className="mt-2 text-sm text-[#52525b]">
            No fue posible cargar el sistema en este momento. Intenta recargar la página o
            escribe a soporte@briannoel.com.
          </p>
          <button
            type="button"
            onClick={() => reset()}
            className="mt-6 inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#3730a3] px-5 py-2.5 text-sm font-semibold text-white"
          >
            Recargar aplicación
          </button>
        </main>
      </body>
    </html>
  );
}
