"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { EllipsisVertical, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";
import { Button } from "./button";
import { Modal } from "./modal";

export interface CardAction {
  key: string;
  label: string;
  description?: string;
  icon?: LucideIcon;
  onSelect: () => void;
  tone?: "default" | "danger";
  ariaLabel?: string;
  disabled?: boolean;
}

interface ActionListProps {
  items: CardAction[];
  onDone: () => void;
}

/** Lista de acciones mostrada dentro de la hoja o menú contextual. */
function ActionList({ items, onDone }: ActionListProps) {
  return (
    <ul className="flex flex-col gap-1 p-0.5">
      {items.map((item) => {
        const Icon = item.icon;
        const isDanger = item.tone === "danger";

        return (
          <li key={item.key}>
            <button
              type="button"
              aria-label={item.ariaLabel ?? item.label}
              disabled={item.disabled}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                item.onSelect();
                onDone();
              }}
              className={cn(
                "group flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition-all active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-50",
                isDanger
                  ? "text-danger hover:bg-danger-soft active:bg-danger-soft/80"
                  : "text-foreground hover:bg-surface-muted active:bg-border/60",
              )}
            >
              {Icon ? (
                <span
                  className={cn(
                    "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors",
                    isDanger
                      ? "bg-danger-soft text-danger group-hover:bg-danger group-hover:text-white"
                      : "bg-surface-muted text-muted group-hover:bg-primary-soft group-hover:text-primary",
                  )}
                >
                  <Icon className="h-4 w-4" aria-hidden />
                </span>
              ) : null}
              <div className="flex min-w-0 flex-1 flex-col">
                <span className={cn("truncate text-xs sm:text-sm font-semibold", isDanger ? "text-danger" : "text-foreground")}>
                  {item.label}
                </span>
                {item.description ? (
                  <span className="truncate text-[11px] text-muted">{item.description}</span>
                ) : null}
              </div>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export interface ActionSheetProps {
  open: boolean;
  titulo?: string;
  items: CardAction[];
  onClose: () => void;
}

/** Hoja de acciones en bottom-sheet móvil con aislamiento de eventos. */
export function ActionSheet({ open, titulo = "Opciones", items, onClose }: ActionSheetProps) {
  return (
    <Modal open={open} titulo={titulo} onClose={onClose}>
      <ActionList items={items} onDone={onClose} />
    </Modal>
  );
}

export interface CardMenuProps {
  items?: CardAction[];
  className?: string;
}

/**
 * Menú contextual de tarjeta:
 * Menú desplegable flotante anclado en la parte superior derecha (debajo del botón trigger),
 * tanto en móvil como en escritorio, con cierre inmediato al hacer clic fuera o presionar Escape.
 */
export function CardMenu({ items = [], className }: CardMenuProps) {
  const [abierto, setAbierto] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Cerrar el popover al hacer click fuera o pulsar Escape
  useEffect(() => {
    if (!abierto) return;
    function alHacerClickFuera(event: PointerEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setAbierto(false);
      }
    }
    function alPresionarEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setAbierto(false);
      }
    }
    document.addEventListener("pointerdown", alHacerClickFuera);
    window.addEventListener("keydown", alPresionarEscape);
    return () => {
      document.removeEventListener("pointerdown", alHacerClickFuera);
      window.removeEventListener("keydown", alPresionarEscape);
    };
  }, [abierto]);

  if (items.length === 0) return null;

  return (
    <div ref={containerRef} className="relative inline-block" onClick={(e) => e.stopPropagation()}>
      <Button
        variant="ghost"
        size="sm"
        className={cn(
          "h-10 w-10 p-0 text-muted hover:bg-surface-muted hover:text-foreground active:scale-95",
          abierto && "bg-surface-muted text-foreground",
          className,
        )}
        aria-label="Más opciones"
        aria-haspopup="menu"
        aria-expanded={abierto}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setAbierto((prev) => !prev);
        }}
      >
        <EllipsisVertical className="h-5 w-5" aria-hidden />
      </Button>

      {/* Menú desplegable flotante anclado a la derecha en la parte superior */}
      {abierto ? (
        <div
          className="absolute right-0 top-full z-50 mt-1 w-52 sm:w-56 rounded-2xl border border-border/80 bg-surface p-1 shadow-float animate-in fade-in zoom-in-95"
          onClick={(e) => e.stopPropagation()}
        >
          <ActionList items={items} onDone={() => setAbierto(false)} />
        </div>
      ) : null}
    </div>
  );
}

export interface CardActionsProps {
  children?: ReactNode;
  className?: string;
}

export function CardActions({ children, className }: CardActionsProps) {
  if (!children) return null;
  return <div className={cn("flex items-center justify-end gap-2", className)}>{children}</div>;
}
