"use client";

import { useId, type CSSProperties } from "react";
import { cn } from "@/lib/utils/cn";

export type BrandIconSize = "xs" | "sm" | "md" | "lg" | "xl";
export type BrandIconVariant = "color" | "monochrome";

export interface BrandIconProps {
  size?: BrandIconSize;
  variant?: BrandIconVariant;
  /** Switches the full-color icon to crisp monochrome ink during @media print */
  printMonochrome?: boolean;
  /** Mark as decorative (aria-hidden) when placed beside the company name */
  decorative?: boolean;
  label?: string;
  className?: string;
}

const SIZE_CLASSES: Record<BrandIconSize, string> = {
  xs: "h-6 w-6",
  sm: "h-9 w-9",
  md: "h-10 w-10",
  lg: "h-11 w-11",
  xl: "h-14 w-14",
};

const TIP_OUTLINE_PATHS = [
  "M49 22.7 C44.9 25.4 40 22.7 37.2 18.6 C41.9 17.2 47.4 18 49 22.7 Z",
  "M49.9 21.8 C45.1 20.5 43.9 15.1 45 10.3 C49.3 12.8 52.3 17.5 49.9 21.8 Z",
  "M41.1 15.6 C37.5 17.9 33.4 15.5 30.9 12 C35 10.8 39.8 11.5 41.1 15.6 Z",
  "M41.8 14.7 C37.5 14.5 35.6 10.1 35.7 5.8 C39.7 7.3 43.1 10.7 41.8 14.7 Z",
  "M31.4 59.4 C28.5 62 24.3 60.5 21.5 57.6 C25.1 55.9 29.6 55.9 31.4 59.4 Z",
  "M31.9 58.7 C28 58.3 26.3 54.2 26.4 50.2 C30.1 51.7 33.2 55 31.9 58.7 Z",
  "M22.7 54 C20.2 56.2 16.6 54.8 14.2 52.3 C17.3 50.9 21.2 50.9 22.7 54 Z",
  "M23.1 53.3 C19.7 53.6 17.6 50.4 17.1 47 C20.5 47.7 23.6 50 23.1 53.3 Z",
] as const;

const BLADE_PATHS = [
  "M77 113 C80.5 98 81 81 76 66 C79 80 78.5 97 74.5 112 Z",
  "M83.5 115 C89.5 100 90.5 84 86.5 69 C92.5 83 92.5 100 87 116 Z",
  "M63.5 108 C63.5 96 60 85 52.5 76 C58.5 86 60.5 96 60.5 107 Z",
  "M69.5 110 C71.5 98 69.5 86 65.5 76 C72 85 73.5 98 72 111 Z",
] as const;

const GRAIN_PATHS = [
  "M78.6 82.3 C72.4 81.6 70 75 70.5 68.7 C76.3 71.2 80.9 76.5 78.6 82.3 Z",
  "M80.2 82.1 C76.6 77 79.9 70.8 84.9 67 C86.9 73 86.1 80 80.2 82.1 Z",
  "M76.9 71.3 C70.8 71.3 67.6 65.3 67.4 59.3 C73.2 60.9 78.3 65.4 76.9 71.3 Z",
  "M78.4 70.9 C74.3 66.5 76.6 60.1 81 55.9 C83.7 61.3 83.7 68.1 78.4 70.9 Z",
  "M73.7 60.5 C68 61.3 64.2 55.9 63.3 50.2 C69 51.1 74.4 54.8 73.7 60.5 Z",
  "M75.1 60 C70.7 56.3 72.2 49.9 75.8 45.4 C79 50.2 79.9 56.7 75.1 60 Z",
  "M69.3 50.2 C63.9 51.6 59.6 46.9 58.1 41.5 C63.7 41.7 69.3 44.6 69.3 50.2 Z",
  "M70.5 49.6 C65.9 46.5 66.6 40.2 69.6 35.5 C73.2 39.8 74.7 45.9 70.5 49.6 Z",
  "M63.6 40.4 C58.6 42.3 54.1 38.3 52 33.3 C57.4 32.9 63.1 35.1 63.6 40.4 Z",
  "M64.8 39.7 C60 37.2 60 31.1 62.3 26.3 C66.2 30 68.4 35.7 64.8 39.7 Z",
  "M56.8 31.2 C52.3 33.6 47.5 30.2 45 25.7 C50.1 24.7 55.7 26.2 56.8 31.2 Z",
  "M57.9 30.4 C53 28.5 52.4 22.8 54.1 17.9 C58.2 21 60.9 26.2 57.9 30.4 Z",
  "M49 22.7 C44.9 25.4 40 22.7 37.2 18.6 C41.9 17.2 47.4 18 49 22.7 Z",
  "M49.9 21.8 C45.1 20.5 43.9 15.1 45 10.3 C49.3 12.8 52.3 17.5 49.9 21.8 Z",
  "M41.1 15.6 C37.5 17.9 33.4 15.5 30.9 12 C35 10.8 39.8 11.5 41.1 15.6 Z",
  "M41.8 14.7 C37.5 14.5 35.6 10.1 35.7 5.8 C39.7 7.3 43.1 10.7 41.8 14.7 Z",
  "M58.3 87.7 C53.7 89 50.1 85 48.6 80.5 C53.3 80.6 58.2 83 58.3 87.7 Z",
  "M59.2 87.2 C55.2 84.8 55.5 79.4 57.8 75.3 C61 78.8 62.5 83.9 59.2 87.2 Z",
  "M53 79.6 C48.9 81.4 44.9 78.2 42.9 74.1 C47.4 73.5 52.3 75.2 53 79.6 Z",
  "M53.8 79.1 C49.7 77.2 49.3 72.1 51 67.9 C54.4 70.8 56.6 75.5 53.8 79.1 Z",
  "M46.7 72.2 C43 74.4 38.8 71.8 36.4 68.1 C40.7 67.1 45.5 68.1 46.7 72.2 Z",
  "M47.4 71.6 C43.3 70.3 42.3 65.5 43.4 61.3 C47 63.7 49.6 67.9 47.4 71.6 Z",
  "M39.4 65.5 C36.1 67.9 31.9 65.9 29.3 62.6 C33.2 61.2 37.9 61.7 39.4 65.5 Z",
  "M40 64.8 C36 64 34.6 59.5 35.2 55.4 C38.9 57.3 41.7 61.1 40 64.8 Z",
  "M31.4 59.4 C28.5 62 24.3 60.5 21.5 57.6 C25.1 55.9 29.6 55.9 31.4 59.4 Z",
  "M31.9 58.7 C28 58.3 26.3 54.2 26.4 50.2 C30.1 51.7 33.2 55 31.9 58.7 Z",
  "M22.7 54 C20.2 56.2 16.6 54.8 14.2 52.3 C17.3 50.9 21.2 50.9 22.7 54 Z",
  "M23.1 53.3 C19.7 53.6 17.6 50.4 17.1 47 C20.5 47.7 23.6 50 23.1 53.3 Z",
] as const;

export function BrandIcon({
  size = "md",
  variant = "color",
  printMonochrome = false,
  decorative = true,
  label = "Brian Noel C.A.",
  className,
}: BrandIconProps) {
  const clipId = useId();
  const isMono = variant === "monochrome";

  const style = {
    "--brand-icon-fill": isMono ? "currentColor" : "var(--color-brand-amber)",
    "--brand-icon-stroke": isMono ? "currentColor" : "var(--color-foreground)",
  } as CSSProperties;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 128 128"
      fill="none"
      style={style}
      data-brand-icon={printMonochrome ? "print-mono" : undefined}
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : label}
      aria-hidden={decorative ? true : undefined}
      className={cn("shrink-0 select-none", SIZE_CLASSES[size], className)}
    >
      <defs>
        <clipPath id={clipId}>
          <rect x="24" y="22" width="84" height="84" rx="15" transform="rotate(19 66 64)" />
        </clipPath>
      </defs>

      <rect
        x="24"
        y="22"
        width="84"
        height="84"
        rx="15"
        transform="rotate(19 66 64)"
        fill="var(--brand-icon-fill)"
        stroke="var(--brand-icon-stroke)"
        strokeWidth="5.5"
      />
      <g
        fill="var(--brand-icon-stroke)"
        stroke="var(--brand-icon-stroke)"
        strokeWidth="5.8"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        {TIP_OUTLINE_PATHS.map((d, i) => (
          <path key={i} d={d} />
        ))}
      </g>

      <rect
        x="24"
        y="22"
        width="84"
        height="84"
        rx="15"
        transform="rotate(19 66 64)"
        fill="var(--brand-icon-fill)"
      />

      <g clipPath={`url(#${clipId})`} fill="var(--color-surface)">
        {BLADE_PATHS.map((d, i) => (
          <path key={i} d={d} />
        ))}
      </g>

      <g fill="var(--color-surface)">
        {GRAIN_PATHS.map((d, i) => (
          <path key={i} d={d} />
        ))}
      </g>
    </svg>
  );
}
