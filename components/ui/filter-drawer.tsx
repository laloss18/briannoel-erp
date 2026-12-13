"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { CalendarDays, ChevronDown, X } from "lucide-react";
import { FormActionBar } from "@/components/ui/form-action-bar";
import { InlineCalendar } from "@/components/ui/inline-calendar";
import {
  SearchableListPopover,
  type SearchableOption,
} from "@/components/ui/searchable-list-popover";
import { SheetDrawer } from "@/components/ui/sheet-drawer";
import { cn } from "@/lib/utils/cn";
import { formatNumber } from "@/lib/utils/format";

export const FILTER_INPUT_CLASS =
  "h-10 min-h-[40px] rounded-xl border border-border/70 bg-surface px-2.5 text-xs font-medium text-foreground placeholder:text-muted/70 hover:bg-surface hover:border-border-strong focus:bg-surface focus:border-primary focus:ring-2 focus:ring-primary/15";

export const FILTER_DATE_CLASS =
  "h-10 min-h-[40px] rounded-xl border border-border/70 bg-surface px-2.5 text-xs font-medium font-mono tabular-nums text-foreground hover:bg-surface hover:border-border-strong focus:bg-surface focus:border-primary focus:ring-2 focus:ring-primary/15";

export const FILTER_SELECT_CLASS =
  "h-10 min-h-[40px] rounded-xl border-border/70 bg-surface text-xs font-medium shadow-none hover:bg-surface hover:border-border-strong focus:border-primary focus:ring-2 focus:ring-primary/15";

function formatIsoDateShort(isoDate: string): string {
  const parts = isoDate.slice(0, 10).split("-");
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function getTodayIsoLocal(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export interface FilterDrawerProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  resultsCount: number;
  resultsLabel: string;
  hasActiveFilters: boolean;
  onReset: () => void;
  children: ReactNode;
}

export function FilterDrawer({
  open,
  onClose,
  title = "Filtros",
  resultsCount,
  resultsLabel,
  hasActiveFilters,
  onReset,
  children,
}: FilterDrawerProps) {
  return (
    <SheetDrawer
      open={open}
      title={title}
      onClose={onClose}
      headerExtra={
        <div className="inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-surface-muted/60 px-2.5 py-1 text-xs font-semibold text-foreground tabular-nums">
          <span className="h-1.5 w-1.5 rounded-full bg-primary shrink-0" aria-hidden="true" />
          <span>
            {formatNumber(resultsCount)} {resultsLabel}
          </span>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-col divide-y divide-border/50 [&_label]:text-xs [&_label]:font-medium [&_label]:text-foreground/80">
          {children}
        </div>

        <div className="sticky bottom-0 -mx-3.5 sm:-mx-4 -mb-3.5 bg-surface/95 backdrop-blur-md px-3.5 sm:px-4 py-3 border-t border-border/60">
          <FormActionBar
            submitType="button"
            size="md"
            cancelLabel="Limpiar"
            submitLabel={`Aplicar (${formatNumber(resultsCount)})`}
            cancelDisabled={!hasActiveFilters}
            onCancel={onReset}
            onSubmit={onClose}
          />
        </div>
      </div>
    </SheetDrawer>
  );
}

export interface FilterSectionProps {
  title: string;
  children: ReactNode;
  className?: string;
}

export function FilterSection({ title, children, className }: FilterSectionProps) {
  return (
    <section
      className={cn(
        "flex flex-col gap-2.5 py-3.5 first:pt-0 last:pb-1",
        className,
      )}
    >
      <h3 className="text-xs font-semibold uppercase tracking-wider text-subtle">{title}</h3>
      {children}
    </section>
  );
}

export interface FilterPillOption<T extends string = string> {
  value: T;
  label: string;
}

export interface FilterPillGroupProps<T extends string = string> {
  label: string;
  options: readonly FilterPillOption<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}

export function FilterPillGroup<T extends string = string>({
  label,
  options,
  value,
  onChange,
  className,
}: FilterPillGroupProps<T>) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <span className="text-xs font-medium text-foreground/80">{label}</span>
      <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
        {options.map((opt) => {
          const active = opt.value === value;
          return (
            <button
              key={opt.value || "__all__"}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(opt.value)}
              className={cn(
                "relative inline-flex h-8.5 items-center justify-center rounded-full border px-3 text-xs transition-all cursor-pointer active:scale-[0.97] after:absolute after:-inset-y-1.5 after:inset-x-0 after:content-['']",
                active
                  ? "bg-primary-soft text-primary border-primary/40 font-semibold"
                  : "bg-surface text-foreground/80 border-border/70 font-medium hover:bg-surface-muted/70",
              )}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export interface FilterSelectProps {
  id?: string;
  label: string;
  value: string;
  defaultValue?: string;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyLabel?: string;
  options: SearchableOption[];
  onChange: (value: string) => void;
  className?: string;
}

export function FilterSelect({
  id,
  label,
  value,
  defaultValue = "",
  placeholder = "Seleccionar",
  searchPlaceholder = "Buscar…",
  emptyLabel = "Sin resultados",
  options,
  onChange,
  className,
}: FilterSelectProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (event: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("touchstart", handleOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("touchstart", handleOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [open]);

  const selectedOption = options.find((o) => o.id === value);
  const hasCustomSelection = value !== defaultValue;

  return (
    <div ref={containerRef} className={cn("relative flex flex-col gap-1", className)}>
      <label htmlFor={id} className="text-xs font-medium text-foreground/80">
        {label}
      </label>

      <div
        className={cn(
          "flex h-10 w-full items-center justify-between rounded-xl border bg-surface transition-colors",
          open
            ? "border-primary ring-1 ring-primary"
            : "border-border/70 hover:border-border-strong",
        )}
      >
        <button
          id={id}
          type="button"
          aria-expanded={open}
          aria-haspopup="listbox"
          onClick={() => {
            setSearch("");
            setOpen((prev) => !prev);
          }}
          className="flex h-10 flex-1 min-w-0 items-center pl-3 pr-1 text-left text-xs font-medium cursor-pointer focus:outline-none focus-visible:outline-none focus-visible:ring-0"
        >
          <span
            className={cn(
              "truncate",
              hasCustomSelection ? "text-foreground font-semibold" : "text-muted",
            )}
          >
            {selectedOption?.label ?? placeholder}
          </span>
        </button>

        <div className="pr-1.5 flex items-center shrink-0">
          {hasCustomSelection ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onChange(defaultValue);
                setOpen(false);
              }}
              aria-label={`Limpiar ${label}`}
              className="relative flex h-7 w-7 items-center justify-center rounded-lg text-muted hover:text-foreground hover:bg-surface-muted/70 cursor-pointer after:absolute after:-inset-1.5 after:content-['']"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              tabIndex={-1}
              onClick={() => {
                setSearch("");
                setOpen((prev) => !prev);
              }}
              aria-label={`Desplegar ${label}`}
              className="relative flex h-7 w-7 items-center justify-center rounded-lg text-muted hover:text-foreground hover:bg-surface-muted/70 cursor-pointer after:absolute after:-inset-1.5 after:content-['']"
            >
              <ChevronDown
                className={cn(
                  "h-3.5 w-3.5 transition-transform duration-150",
                  open && "rotate-180 text-primary",
                )}
                aria-hidden="true"
              />
            </button>
          )}
        </div>
      </div>

      {open ? (
        <SearchableListPopover
          title={label}
          closeAriaLabel={`Cerrar selector de ${label}`}
          listboxAriaLabel={`Opciones de ${label}`}
          searchPlaceholder={searchPlaceholder}
          searchAriaLabel={`Buscar ${label}`}
          searchValue={search}
          onSearchChange={setSearch}
          options={options}
          selectedId={value}
          emptyLabel={emptyLabel}
          onSelect={(nextId) => {
            onChange(nextId);
            setOpen(false);
          }}
          onClose={() => setOpen(false)}
          className="left-0 right-0 sm:w-full"
        />
      ) : null}
    </div>
  );
}

export interface FilterDateInputProps {
  id?: string;
  label: string;
  value: string;
  onChange: (isoDate: string) => void;
  placeholder?: string;
  alignPopover?: "left" | "right";
  className?: string;
}

export function FilterDateInput({
  id,
  label,
  value,
  onChange,
  placeholder = "Elegir fecha",
  alignPopover = "left",
  className,
}: FilterDateInputProps) {
  const [open, setOpen] = useState(false);
  const [openUpward, setOpenUpward] = useState(true);
  const containerRef = useRef<HTMLDivElement>(null);

  const toggleOpen = () => {
    setOpen((prev) => {
      const next = !prev;
      if (next && containerRef.current && typeof window !== "undefined") {
        const rect = containerRef.current.getBoundingClientRect();
        const spaceBelow = window.innerHeight - rect.bottom;
        const spaceAbove = rect.top;
        setOpenUpward(spaceBelow < 320 && spaceAbove >= spaceBelow);
      }
      return next;
    });
  };

  useEffect(() => {
    if (!open) return;
    const handleOutside = (event: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("touchstart", handleOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("touchstart", handleOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [open]);

  const hasValue = Boolean(value);

  return (
    <div ref={containerRef} className={cn("relative flex flex-col gap-1 min-w-0", className)}>
      <label htmlFor={id} className="text-xs font-medium text-foreground/80">
        {label}
      </label>

      <div
        className={cn(
          "flex h-10 w-full items-center justify-between rounded-xl border bg-surface transition-colors",
          open
            ? "border-primary ring-1 ring-primary"
            : "border-border/70 hover:border-border-strong",
        )}
      >
        <button
          id={id}
          type="button"
          aria-expanded={open}
          aria-haspopup="dialog"
          onClick={toggleOpen}
          className="flex h-10 flex-1 min-w-0 items-center gap-1.5 pl-2.5 pr-1 text-left text-xs font-medium cursor-pointer focus:outline-none focus-visible:outline-none focus-visible:ring-0"
        >
          <CalendarDays className="h-3.5 w-3.5 shrink-0 text-muted" aria-hidden="true" />
          <span
            className={cn(
              "truncate",
              hasValue ? "font-mono tabular-nums font-semibold text-foreground" : "text-muted",
            )}
          >
            {hasValue ? formatIsoDateShort(value) : placeholder}
          </span>
        </button>

        <div className="pr-1 flex items-center shrink-0">
          {hasValue ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onChange("");
                setOpen(false);
              }}
              aria-label={`Limpiar ${label}`}
              className="relative flex h-7 w-7 items-center justify-center rounded-lg text-muted hover:text-foreground hover:bg-surface-muted/70 cursor-pointer focus-visible:outline-none focus-visible:ring-0 after:absolute after:-inset-1.5 after:content-['']"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              tabIndex={-1}
              onClick={toggleOpen}
              aria-label={`Abrir calendario de ${label}`}
              className="relative flex h-7 w-7 items-center justify-center rounded-lg text-muted hover:text-foreground hover:bg-surface-muted/70 cursor-pointer focus-visible:outline-none focus-visible:ring-0 after:absolute after:-inset-1.5 after:content-['']"
            >
              <ChevronDown
                className={cn(
                  "h-3.5 w-3.5 transition-transform duration-150",
                  open && "rotate-180 text-primary",
                )}
                aria-hidden="true"
              />
            </button>
          )}
        </div>
      </div>

      {open ? (
        <div
          role="dialog"
          aria-label={`Calendario para ${label}`}
          onClick={(e) => e.stopPropagation()}
          className={cn(
            "absolute z-50 w-64 sm:w-72 rounded-2xl border border-border bg-surface p-3 shadow-xl animate-in fade-in duration-150",
            openUpward
              ? "bottom-full mb-1.5 slide-in-from-bottom-1"
              : "top-full mt-1.5 slide-in-from-top-1",
            alignPopover === "right" ? "right-0" : "left-0",
          )}
        >
          <div className="flex items-center justify-between pb-2 mb-2 border-b border-border/50">
            <span className="text-xs font-bold text-foreground">{label}</span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  onChange(getTodayIsoLocal());
                  setOpen(false);
                }}
                className="rounded-lg px-2 py-1 text-xs font-semibold text-primary hover:bg-primary-soft/60 cursor-pointer transition-colors"
              >
                Hoy
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Cerrar calendario"
                className="flex h-7 w-7 items-center justify-center rounded-lg text-muted hover:text-foreground hover:bg-surface-muted cursor-pointer"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          <InlineCalendar
            value={value}
            onSelectDate={(iso) => {
              onChange(iso);
              setOpen(false);
            }}
          />
        </div>
      ) : null}
    </div>
  );
}

export interface FilterRangeSliderProps {
  label: string;
  min?: number;
  max?: number;
  step?: number;
  valueMin: number;
  valueMax: number;
  unit?: string;
  onChange: (nextMin: number, nextMax: number) => void;
  className?: string;
}

export function FilterRangeSlider({
  label,
  min = 0,
  max = 100,
  step = 5,
  valueMin,
  valueMax,
  unit = "pts",
  onChange,
  className,
}: FilterRangeSliderProps) {
  const safeMin = Math.max(min, Math.min(valueMin, valueMax));
  const safeMax = Math.min(max, Math.max(valueMax, valueMin));
  const isFiltered = safeMin > min || safeMax < max;
  const span = max - min || 1;
  const leftPct = ((safeMin - min) / span) * 100;
  const widthPct = ((safeMax - safeMin) / span) * 100;

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-foreground/80">{label}</span>
        <div className="flex items-center gap-1.5">
          <span
            className={cn(
              "inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-mono tabular-nums",
              isFiltered
                ? "bg-primary-soft text-primary border-primary/40 font-semibold"
                : "bg-surface-muted/60 text-muted border-border/60 font-medium",
            )}
          >
            {isFiltered ? `${safeMin} – ${safeMax} ${unit}` : `Todos (${min}–${max} ${unit})`}
          </span>
          {isFiltered ? (
            <button
              type="button"
              onClick={() => onChange(min, max)}
              aria-label={`Restablecer ${label}`}
              className="relative flex h-6 w-6 items-center justify-center rounded-full text-muted hover:text-foreground hover:bg-surface-muted cursor-pointer after:absolute after:-inset-1.5 after:content-['']"
            >
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          ) : null}
        </div>
      </div>

      {/* Dual-handle range track */}
      <div className="relative flex h-7 items-center select-none">
        <div className="h-1.5 w-full rounded-full bg-border/70" />
        <div
          className="pointer-events-none absolute h-1.5 rounded-full bg-primary transition-all duration-75"
          style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
        />

        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={safeMin}
          aria-label={`${label} mínimo`}
          onChange={(e) => {
            const next = Number(e.target.value);
            onChange(Math.min(next, safeMax), safeMax);
          }}
          className="pointer-events-none absolute inset-0 h-full w-full appearance-none bg-transparent [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:h-4.5 [&::-webkit-slider-thumb]:w-4.5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-surface [&::-webkit-slider-thumb]:bg-primary [&::-webkit-slider-thumb]:shadow-xs [&::-webkit-slider-thumb]:cursor-pointer [&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:h-4.5 [&::-moz-range-thumb]:w-4.5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-surface [&::-moz-range-thumb]:bg-primary [&::-moz-range-thumb]:shadow-xs [&::-moz-range-thumb]:cursor-pointer"
          style={{ zIndex: safeMin > max - step * 2 ? 4 : 3 }}
        />
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={safeMax}
          aria-label={`${label} máximo`}
          onChange={(e) => {
            const next = Number(e.target.value);
            onChange(safeMin, Math.max(next, safeMin));
          }}
          className="pointer-events-none absolute inset-0 h-full w-full appearance-none bg-transparent [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:h-4.5 [&::-webkit-slider-thumb]:w-4.5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-surface [&::-webkit-slider-thumb]:bg-primary [&::-webkit-slider-thumb]:shadow-xs [&::-webkit-slider-thumb]:cursor-pointer [&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:h-4.5 [&::-moz-range-thumb]:w-4.5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-surface [&::-moz-range-thumb]:bg-primary [&::-moz-range-thumb]:shadow-xs [&::-moz-range-thumb]:cursor-pointer"
          style={{ zIndex: 3 }}
        />
      </div>

      <div className="flex items-center justify-between text-xs font-mono tabular-nums text-muted/80 px-0.5">
        <span>{min}</span>
        <span>40</span>
        <span>70</span>
        <span>
          {max} {unit}
        </span>
      </div>
    </div>
  );
}
