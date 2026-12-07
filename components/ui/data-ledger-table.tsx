"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

export interface DataLedgerColumn<T> {
  key: string;
  header: ReactNode;
  align?: "left" | "right" | "center";
  className?: string;
  render: (row: T) => ReactNode;
}

export interface DataLedgerTableProps<T> {
  columns: DataLedgerColumn<T>[];
  rows: T[];
  getRowKey: (row: T) => string;
  onRowClick?: (row: T) => void;
  isRowSelected?: (row: T) => boolean;
  ariaLabel: string;
  className?: string;
}

export function DataLedgerTable<T>({
  columns,
  rows,
  getRowKey,
  onRowClick,
  isRowSelected,
  ariaLabel,
  className,
}: DataLedgerTableProps<T>) {
  return (
    <div
      className={cn(
        "w-full overflow-x-auto rounded-[var(--radius-card)] border border-border bg-surface shadow-card",
        className,
      )}
    >
      <table aria-label={ariaLabel} className="w-full border-collapse text-left text-xs">
        <thead className="sticky top-0 z-10 bg-surface-hover/95 backdrop-blur-xs">
          <tr className="border-b border-border bg-surface-muted/60">
            {columns.map((col) => (
              <th
                key={col.key}
                scope="col"
                className={cn(
                  "px-3.5 py-2.5 text-xs font-bold uppercase tracking-wider text-subtle whitespace-nowrap",
                  col.align === "right" && "text-right",
                  col.align === "center" && "text-center",
                  col.className,
                )}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border/70">
          {rows.map((row) => {
            const selected = isRowSelected ? isRowSelected(row) : false;
            return (
              <tr
                key={getRowKey(row)}
                onClick={
                  onRowClick
                    ? (e) => {
                        const target = e.target as HTMLElement | null;
                        if (
                          target?.closest(
                            "button, a, input, select, textarea, [role='button'], [role='checkbox'], [data-card-menu]",
                          )
                        ) {
                          return;
                        }
                        onRowClick(row);
                      }
                    : undefined
                }
                className={cn(
                  "transition-colors duration-150 hover:bg-surface-hover",
                  onRowClick && "cursor-pointer",
                  selected && "bg-primary-soft/50",
                )}
              >
                {columns.map((col) => (
                  <td
                    key={col.key}
                    className={cn(
                      "px-3.5 py-3 align-middle text-xs text-foreground",
                      col.align === "right" && "text-right",
                      col.align === "center" && "text-center",
                      col.className,
                    )}
                  >
                    {col.render(row)}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
