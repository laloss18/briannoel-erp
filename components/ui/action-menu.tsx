"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { EllipsisVertical, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils/cn";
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
  separator?: boolean;
}

interface ActionListProps {
  items: CardAction[];
  onDone: () => void;
}

function ActionList({ items, onDone }: ActionListProps) {
  return (
    <ul className="flex flex-col gap-0.5 p-0.5">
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
              <div className="flex min-w-0 flex-1 flex-col justify-center">
                <span
                  className={cn(
                    "text-xs sm:text-sm font-semibold leading-normal whitespace-normal",
                    isDanger ? "text-danger" : "text-foreground",
                  )}
                >
                  {item.label}
                </span>
                {item.description ? (
                  <span className="text-[11px] leading-snug text-muted whitespace-normal break-words mt-0.5">
                    {item.description}
                  </span>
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
  ariaLabel?: string;
}

export function CardMenu({ items = [], className, ariaLabel = "Más opciones" }: CardMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    function handleOutsideClick(event: PointerEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    }
    document.addEventListener("pointerdown", handleOutsideClick);
    window.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("pointerdown", handleOutsideClick);
      window.removeEventListener("keydown", handleEscape);
    };
  }, [isOpen]);

  if (items.length === 0) return null;

  return (
    <div ref={containerRef} className="relative inline-block" onClick={(e) => e.stopPropagation()}>
      <Button
        variant="ghost"
        size="sm"
        className={cn(
          "h-10 w-10 p-0 text-muted hover:bg-surface-muted hover:text-foreground active:scale-95",
          isOpen && "bg-surface-muted text-foreground",
          className,
        )}
        aria-label={ariaLabel}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setIsOpen((prev) => !prev);
        }}
      >
        <EllipsisVertical className="h-5 w-5" aria-hidden />
      </Button>

      {isOpen ? (
        <div
          className="absolute right-0 top-full z-50 mt-1 w-64 sm:w-72 max-w-[calc(100vw-2rem)] rounded-2xl border border-border/80 bg-surface p-1.5 shadow-float animate-in fade-in zoom-in-95"
          onClick={(e) => e.stopPropagation()}
        >
          <ActionList items={items} onDone={() => setIsOpen(false)} />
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
