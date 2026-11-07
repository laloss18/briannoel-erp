"use client";

import { useEffect, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, X } from "lucide-react";
import { cn } from "@/lib/utils/cn";

const emptySubscribe = () => () => {};

export interface SheetDrawerProps {
  open: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  headerExtra?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  maxWidth?: string;
}

export function SheetDrawer({
  open,
  onClose,
  title,
  headerExtra,
  children,
  className,
  maxWidth = "max-w-md",
}: SheetDrawerProps) {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  // Close on Escape key
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  // Lock background scroll when open
  useEffect(() => {
    if (open) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  if (!open || !mounted) return null;

  const content = (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center md:items-center animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Drawer Container (Bottom Sheet on Mobile, Modal on Desktop) */}
      <div
        className={cn(
          "relative flex flex-col w-full bg-surface border-t md:border border-border shadow-2xl z-[60]",
          // Mobile: Bottom-sheet slide-up
          "max-h-[92vh] rounded-t-[28px] animate-in slide-in-from-bottom duration-250 ease-out",
          // Desktop: Centered card
          "md:rounded-3xl md:animate-in md:zoom-in-95 md:duration-150 md:max-h-[88vh]",
          maxWidth,
          className,
        )}
      >
        {/* Mobile Pull Handle */}
        <div className="mx-auto mt-2.5 mb-1 h-1 w-11 rounded-full bg-border/80 shrink-0 md:hidden" />

        {/* Header */}
        <div className="flex h-14 items-center justify-between px-4 border-b border-border/50 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={onClose}
              className="flex h-8 w-8 items-center justify-center rounded-full text-muted hover:bg-surface-muted hover:text-foreground cursor-pointer transition-colors"
              aria-label="Cerrar ventana"
            >
              <ChevronLeft className="h-5 w-5 md:hidden" aria-hidden />
              <X className="hidden h-4 w-4 md:inline" aria-hidden />
            </button>
            {title && (
              <h2 className="text-sm sm:text-base font-extrabold text-foreground truncate">
                {title}
              </h2>
            )}
          </div>

          {headerExtra && <div className="shrink-0">{headerExtra}</div>}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-4 py-3">{children}</div>
      </div>
    </div>
  );

  return createPortal(content, document.body);
}
