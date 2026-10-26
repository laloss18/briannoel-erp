"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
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
    <ul className="flex flex-col gap-1.5 p-1">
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
                onDone();
                item.onSelect();
              }}
              className={cn(
                "group flex min-h-[50px] w-full items-center gap-3.5 rounded-2xl px-3.5 py-2.5 text-left transition-all active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-50",
                isDanger
                  ? "text-danger hover:bg-danger-soft active:bg-danger-soft/80"
                  : "text-foreground hover:bg-surface-muted active:bg-border/60",
              )}
            >
              {Icon ? (
                <span
                  className={cn(
                    "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors",
                    isDanger
                      ? "bg-danger-soft text-danger group-hover:bg-danger group-hover:text-white"
                      : "bg-surface-muted text-muted group-hover:bg-primary-soft group-hover:text-primary",
                  )}
                >
                  <Icon className="h-4.5 w-4.5" aria-hidden />
                </span>
              ) : null}
              <div className="flex min-w-0 flex-1 flex-col">
                <span className={cn("truncate text-sm font-semibold", isDanger ? "text-danger" : "text-foreground")}>
                  {item.label}
                </span>
                {item.description ? (
                  <span className="truncate text-xs text-muted">{item.description}</span>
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

function subscribeMediaQuery(callback: () => void) {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return () => {};
  }
  const mq = window.matchMedia("(min-width: 768px)");
  mq.addEventListener("change", callback);
  return () => mq.removeEventListener("change", callback);
}

function getDesktopSnapshot() {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(min-width: 768px)").matches;
}

function getDesktopServerSnapshot() {
  return false;
}

/**
 * Menú contextual de tarjeta:
 * - En Desktop (>= md): Menú desplegable flotante anclado, con cierre inmediato al pulsar fuera.
 * - En Móvil (< md): Hoja inferior (Bottom Sheet) accesible con el pulgar.
 */
export function CardMenu({ items = [], className }: CardMenuProps) {
  const [abierto, setAbierto] = useState(false);
  const isDesktop = useSyncExternalStore(subscribeMediaQuery, getDesktopSnapshot, getDesktopServerSnapshot);
  const containerRef = useRef<HTMLDivElement>(null);

  // Cerrar el popover en desktop al hacer click fuera o pulsar Escape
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

      {/* Popover en Desktop: menú desplegable flotante sin backdrop ni modal */}
      {abierto && isDesktop ? (
        <div className="absolute right-0 top-full z-40 mt-1 w-56 rounded-2xl border border-border/70 bg-surface p-1 shadow-float animate-in fade-in zoom-in-95">
          <ActionList items={items} onDone={() => setAbierto(false)} />
        </div>
      ) : null}

      {/* Bottom Sheet en Móvil: solo montado cuando no es pantalla desktop */}
      {abierto && !isDesktop ? (
        <ActionSheet open={abierto} titulo="Opciones" items={items} onClose={() => setAbierto(false)} />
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
