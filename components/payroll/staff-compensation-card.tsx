"use client";

import { ChevronRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import {
  buildCompensationBreakdownRows,
  getCompensationSummarySubtitle,
  type CompensationBreakdownRow,
} from "@/lib/domain/payroll";
import { useCurrencyRef } from "@/lib/hooks/use-currency-ref";
import { cn } from "@/lib/utils/cn";
import type { Profile, Role } from "@/types";

export interface StaffCompensationCardProps {
  profile: Profile;
  onEdit?: (profileId: string) => void;
}

const ROLE_META: Record<
  Role,
  {
    label: string;
    tone: "primary" | "info" | "success" | "warning" | "neutral";
  }
> = {
  owner: { label: "Dueño", tone: "primary" },
  admin: { label: "Admin", tone: "primary" },
  almacen: { label: "Almacenista", tone: "neutral" },
  supervisor: { label: "Supervisor", tone: "info" },
  cobrador: { label: "Cobrador", tone: "success" },
  promotor: { label: "Promotor", tone: "warning" },
};

const DOT_TONE_CLASS: Record<CompensationBreakdownRow["tone"], string> = {
  primary: "bg-primary",
  info: "bg-info",
  success: "bg-success",
};

/**
 * Plain-language StaffCompensationCard (no cryptic incentive chips):
 * - Zone 1 (Header): Name + Role badge + category-based summary subtitle (left) and Base salary per payroll + chevron (right).
 * - Zone 2 (Breakdown): Clean concept -> value rows ordered by role priority, safe on 360px+ mobile viewports.
 */
export function StaffCompensationCard({ profile, onEdit }: StaffCompensationCardProps) {
  const { formatRef } = useCurrencyRef();
  const comp = profile.compensation;
  const roleMeta = ROLE_META[profile.role] ?? ROLE_META.promotor;
  const isInteractive = Boolean(onEdit);

  const rows = buildCompensationBreakdownRows(profile.role, comp, formatRef);
  const subtitle = getCompensationSummarySubtitle(comp, rows, isInteractive);

  return (
    <Card
      onClick={isInteractive ? () => onEdit?.(profile.id) : undefined}
      role={isInteractive ? "button" : undefined}
      tabIndex={isInteractive ? 0 : undefined}
      aria-label={isInteractive ? `Configurar sueldo de ${profile.name}` : undefined}
      onKeyDown={
        isInteractive
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onEdit?.(profile.id);
              }
            }
          : undefined
      }
      className={cn(
        "cv-card group flex flex-col gap-3 p-4 transition-[transform,box-shadow,border-color] duration-160 ease-out hover:shadow-card hover:border-border-strong active:scale-[0.985] rounded-2xl",
        isInteractive &&
          "cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
      )}
    >
      {/* Zone 1: Identity & Summary (left) + Base Salary per Payroll (right) */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h4 className="text-base font-bold tracking-tight text-foreground truncate">
              {profile.name}
            </h4>
            <Badge tone={roleMeta.tone} size="sm" className="shrink-0">
              {roleMeta.label}
            </Badge>
          </div>
          <p className="text-xs text-muted font-medium leading-snug mt-1">{subtitle}</p>
        </div>

        <div className="flex items-center gap-2 shrink-0 text-right">
          <div>
            <p className="text-lg font-extrabold tracking-tight text-foreground font-mono tabular-nums leading-tight">
              {comp ? formatRef(comp.baseSalaryUsd) : "—"}
            </p>
            <p className="text-xs text-muted font-medium">Base por nómina</p>
          </div>
          {isInteractive && (
            <ChevronRight
              className="h-4 w-4 text-muted group-hover:text-foreground transition-colors shrink-0"
              aria-hidden
            />
          )}
        </div>
      </div>

      {/* Zone 2: Plain-language concept -> value breakdown (zero chips) */}
      {rows.length > 0 && (
        <div className="flex flex-col divide-y divide-border/40 pt-2.5 border-t border-border/50">
          {rows.map((row) => (
            <div
              key={row.key}
              className="flex items-start justify-between gap-2 py-1.5 first:pt-0 last:pb-0 text-xs"
            >
              <span className="flex items-start gap-2 min-w-0">
                <span
                  className={cn(
                    "mt-1.5 h-1.5 w-1.5 rounded-full shrink-0",
                    DOT_TONE_CLASS[row.tone],
                  )}
                  aria-hidden
                />
                <span className="text-muted font-medium leading-snug">{row.label}</span>
              </span>
              <span
                className={cn(
                  "font-mono tabular-nums font-bold whitespace-nowrap shrink-0 text-right",
                  row.category === "bono" ? "text-success" : "text-foreground",
                )}
              >
                {row.value}
              </span>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
