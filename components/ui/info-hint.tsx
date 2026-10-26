"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Info } from "lucide-react";
import { cn } from "@/lib/cn";

export interface InfoHintProps {
  /** Texto de ayuda que se muestra al tocar el icono. */
  texto: string;
  label?: string;
  className?: string;
}

const ANCHO = 264;
const MARGEN = 8;

/**
 * Pista de ayuda táctil: un icono ⓘ que abre una nota breve.
 * Funciona igual en móvil y escritorio (sin gestos ocultos) y mantiene
 * la nota dentro de la pantalla aunque el icono esté cerca del borde.
 */
export function InfoHint({ texto, label = "Más información", className }: InfoHintProps) {
  const [abierto, setAbierto] = useState(false);
  const [coords, setCoords] = useState<{ left: number; top: number; width: number } | null>(null);
  const ref = useRef<HTMLSpanElement>(null);
  const botonRef = useRef<HTMLButtonElement>(null);

  const posicionar = useCallback(() => {
    const boton = botonRef.current;
    if (!boton) return;
    const rect = boton.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const width = Math.min(ANCHO, vw - MARGEN * 2);
    let left = rect.left;
    if (left + width > vw - MARGEN) left = vw - width - MARGEN;
    if (left < MARGEN) left = MARGEN;
    const alto = ref.current?.offsetHeight ?? 140;
    let top = rect.bottom + 6;
    if (top + alto > vh - MARGEN) top = Math.max(MARGEN, rect.top - alto - 6);
    setCoords({ left, top, width });
  }, []);

  function alternar() {
    if (abierto) {
      setAbierto(false);
      return;
    }
    posicionar();
    setAbierto(true);
  }

  useEffect(() => {
    if (!abierto) return;
    const alClicFuera = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setAbierto(false);
    };
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAbierto(false);
    };
    const alMover = () => posicionar();
    document.addEventListener("mousedown", alClicFuera);
    document.addEventListener("keydown", alTeclear);
    window.addEventListener("resize", alMover);
    window.addEventListener("scroll", alMover, true);
    return () => {
      document.removeEventListener("mousedown", alClicFuera);
      document.removeEventListener("keydown", alTeclear);
      window.removeEventListener("resize", alMover);
      window.removeEventListener("scroll", alMover, true);
    };
  }, [abierto, posicionar]);

  return (
    <span ref={ref} className="relative inline-flex">
      <button
        ref={botonRef}
        type="button"
        aria-label={label}
        aria-expanded={abierto}
        aria-haspopup="true"
        onClick={alternar}
        className={cn(
          "relative inline-flex h-5 w-5 items-center justify-center rounded-full text-muted transition-colors hover:text-foreground after:absolute after:-inset-3 after:content-['']",
          abierto ? "text-primary" : "",
          className,
        )}
      >
        <Info className="h-3.5 w-3.5" aria-hidden />
      </button>
      {abierto && coords ? (
        <span
          role="tooltip"
          style={{ left: coords.left, top: coords.top, width: coords.width }}
          className="fixed z-[60] rounded-2xl bg-slate-900/95 p-3 text-xs font-normal leading-snug text-white shadow-float backdrop-blur"
        >
          {texto}
        </span>
      ) : null}
    </span>
  );
}
