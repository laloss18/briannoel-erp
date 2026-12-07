"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils/cn";

const MONTH_NAMES = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];

const WEEKDAY_LABELS = ["Lu", "Ma", "Mi", "Ju", "Vi", "Sa", "Do"];

interface MonthCursor {
  year: number;
  month: number;
}

function parseYmdToMonth(isoDate: string): MonthCursor {
  const parts = isoDate.slice(0, 10).split("-");
  const year = Number(parts[0]);
  const month = Number(parts[1]) - 1;
  if (Number.isFinite(year) && Number.isFinite(month) && month >= 0 && month <= 11) {
    return { year, month };
  }
  const now = new Date();
  return { year: now.getFullYear(), month: now.getMonth() };
}

function formatYmd(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export interface InlineCalendarProps {
  value: string;
  onSelectDate: (isoDate: string) => void;
  className?: string;
}

/** Monthly grid calendar highlighting strictly the active `value` date. */
export function InlineCalendar({ value, onSelectDate, className }: InlineCalendarProps) {
  const [prevValue, setPrevValue] = useState(value);
  const [viewMonth, setViewMonth] = useState<MonthCursor>(() => parseYmdToMonth(value));

  if (value !== prevValue) {
    setPrevValue(value);
    setViewMonth(parseYmdToMonth(value));
  }

  const firstWeekdaySunday0 = new Date(viewMonth.year, viewMonth.month, 1).getDay();
  const leadingEmptyCells = (firstWeekdaySunday0 + 6) % 7;
  const daysInMonth = new Date(viewMonth.year, viewMonth.month + 1, 0).getDate();
  const normalizedSelected = value.slice(0, 10);

  const shiftMonth = (delta: number) => {
    setViewMonth((prev) => {
      const next = new Date(prev.year, prev.month + delta, 1);
      return { year: next.getFullYear(), month: next.getMonth() };
    });
  };

  const monthTitle = `${MONTH_NAMES[viewMonth.month]} ${viewMonth.year}`;

  return (
    <div className={cn("flex flex-col gap-2 select-none", className)} role="region" aria-label="Calendario">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => shiftMonth(-1)}
          aria-label="Mes anterior"
          className="flex h-8 w-8 items-center justify-center rounded-xl text-muted hover:bg-surface-muted hover:text-foreground transition-colors cursor-pointer active:scale-95"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        </button>

        <span className="text-xs font-bold text-foreground tracking-tight">{monthTitle}</span>

        <button
          type="button"
          onClick={() => shiftMonth(1)}
          aria-label="Mes siguiente"
          className="flex h-8 w-8 items-center justify-center rounded-xl text-muted hover:bg-surface-muted hover:text-foreground transition-colors cursor-pointer active:scale-95"
        >
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="grid grid-cols-7 gap-0.5 text-center">
        {WEEKDAY_LABELS.map((dayName) => (
          <span key={dayName} className="py-0.5 text-[11px] font-semibold text-muted">
            {dayName}
          </span>
        ))}

        {Array.from({ length: leadingEmptyCells }).map((_, idx) => (
          <span key={`empty-${idx}`} aria-hidden="true" />
        ))}

        {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((day) => {
          const dayIso = formatYmd(viewMonth.year, viewMonth.month, day);
          const isSelected = dayIso === normalizedSelected;

          return (
            <button
              key={dayIso}
              type="button"
              onClick={() => onSelectDate(dayIso)}
              aria-pressed={isSelected}
              aria-label={`${day} de ${monthTitle}`}
              className={cn(
                "flex h-8 w-full items-center justify-center rounded-xl text-xs font-semibold transition-all cursor-pointer active:scale-95",
                isSelected
                  ? "bg-primary text-white font-bold shadow-xs"
                  : "text-foreground hover:bg-surface-muted",
              )}
            >
              {day}
            </button>
          );
        })}
      </div>
    </div>
  );
}
