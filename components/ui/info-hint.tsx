"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Info } from "lucide-react";
import { cn } from "@/lib/utils/cn";

export interface InfoHintProps {
  texto: string;
  label?: string;
  className?: string;
}

const TOOLTIP_WIDTH = 264;
const TOOLTIP_MARGIN = 8;

export function InfoHint({ texto, label = "Más información", className }: InfoHintProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [coords, setCoords] = useState<{ left: number; top: number; width: number } | null>(null);
  const ref = useRef<HTMLSpanElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const updatePosition = useCallback(() => {
    const button = buttonRef.current;
    if (!button) return;
    const rect = button.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const width = Math.min(TOOLTIP_WIDTH, vw - TOOLTIP_MARGIN * 2);
    let left = rect.left;
    if (left + width > vw - TOOLTIP_MARGIN) left = vw - width - TOOLTIP_MARGIN;
    if (left < TOOLTIP_MARGIN) left = TOOLTIP_MARGIN;
    const height = ref.current?.offsetHeight ?? 140;
    let top = rect.bottom + 6;
    if (top + height > vh - TOOLTIP_MARGIN) top = Math.max(TOOLTIP_MARGIN, rect.top - height - 6);
    setCoords({ left, top, width });
  }, []);

  function toggleOpen() {
    if (isOpen) {
      setIsOpen(false);
      return;
    }
    updatePosition();
    setIsOpen(true);
  }

  useEffect(() => {
    if (!isOpen) return;
    const handleOutsideClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setIsOpen(false);
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsOpen(false);
    };
    const handleViewportChange = () => updatePosition();
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", handleViewportChange);
    window.addEventListener("scroll", handleViewportChange, true);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", handleViewportChange);
      window.removeEventListener("scroll", handleViewportChange, true);
    };
  }, [isOpen, updatePosition]);

  return (
    <span ref={ref} className="relative inline-flex">
      <button
        ref={buttonRef}
        type="button"
        aria-label={label}
        aria-expanded={isOpen}
        aria-haspopup="true"
        onClick={toggleOpen}
        className={cn(
          "relative inline-flex min-h-[44px] min-w-[44px] -m-3 p-3 items-center justify-center rounded-full text-muted transition-colors hover:text-foreground cursor-pointer",
          isOpen ? "text-primary" : "",
          className,
        )}
      >
        <Info className="h-3.5 w-3.5" aria-hidden />
      </button>
      {isOpen && coords ? (
        <span
          role="tooltip"
          style={{ left: coords.left, top: coords.top, width: coords.width }}
          className="fixed z-[60] rounded-[var(--radius-card)] bg-foreground/95 p-3 text-xs font-normal leading-snug text-surface shadow-float backdrop-blur"
        >
          {texto}
        </span>
      ) : null}
    </span>
  );
}
