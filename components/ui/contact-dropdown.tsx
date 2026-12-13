"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, MapPin, MessageCircle, Phone } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { buildCallUrl, buildMapUrl, buildWhatsAppUrl } from "@/lib/utils/contact";

export interface ContactDropdownProps {
  nombre: string;
  telefono?: string | null;
  latitud?: number | null;
  longitud?: number | null;
  mensajeWhatsApp?: string;
  className?: string;
  fullWidth?: boolean;
}

export function ContactDropdown({
  nombre,
  telefono,
  latitud,
  longitud,
  mensajeWhatsApp,
  className,
  fullWidth = false,
}: ContactDropdownProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const telHref = telefono ? buildCallUrl(telefono) : null;
  const waHref = telefono ? buildWhatsAppUrl(telefono, mensajeWhatsApp) : null;
  const mapaHref = buildMapUrl(latitud, longitud);

  useEffect(() => {
    if (!open) return;

    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  if (!telHref && !waHref && !mapaHref) {
    return null;
  }

  return (
    <div
      ref={containerRef}
      className={cn("relative inline-block", fullWidth ? "w-full" : "w-full", className)}
    >
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={`Contactar a ${nombre}`}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen((prev) => !prev);
        }}
        className={cn(
          "relative inline-flex h-10 w-full items-center justify-center gap-1 rounded-xl border border-border/70 bg-surface px-2 text-xs font-semibold text-foreground transition-all duration-150 active:scale-[0.98] hover:bg-surface-muted/70 hover:border-border-strong cursor-pointer select-none after:absolute after:-inset-y-1 after:inset-x-0 after:content-['']",
          open && "bg-surface-muted border-primary/50 ring-2 ring-primary/15",
        )}
      >
        <Phone className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
        <span className="hidden xs:inline truncate">Contactar</span>
        <ChevronDown
          className={cn("h-3.5 w-3.5 text-muted shrink-0 transition-transform duration-150", open && "rotate-180")}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          role="menu"
          aria-orientation="vertical"
          className="absolute bottom-full left-0 mb-2 w-48 sm:w-52 z-30 rounded-2xl border border-border/80 bg-surface p-1.5 shadow-xl animate-in fade-in zoom-in-95 duration-150"
        >
          <div className="flex flex-col gap-1">
            {telHref && (
              <a
                href={telHref}
                role="menuitem"
                aria-label={`Llamar a ${nombre}`}
                onClick={(e) => {
                  e.stopPropagation();
                  setOpen(false);
                }}
                className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-semibold text-foreground hover:bg-surface-muted transition-colors active:scale-[0.98]"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
                  <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <span>Llamar por teléfono</span>
              </a>
            )}

            {waHref && (
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                role="menuitem"
                aria-label={`WhatsApp a ${nombre}`}
                onClick={(e) => {
                  e.stopPropagation();
                  setOpen(false);
                }}
                className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-semibold text-foreground hover:bg-surface-muted transition-colors active:scale-[0.98]"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-success-soft text-success">
                  <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <span>Enviar WhatsApp</span>
              </a>
            )}

            {mapaHref && (
              <a
                href={mapaHref}
                target="_blank"
                rel="noopener noreferrer"
                role="menuitem"
                aria-label={`Ver mapa de ${nombre}`}
                onClick={(e) => {
                  e.stopPropagation();
                  setOpen(false);
                }}
                className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-semibold text-foreground hover:bg-surface-muted transition-colors active:scale-[0.98]"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-warning-soft text-warning">
                  <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <span>Ver ubicación en Mapa</span>
              </a>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
