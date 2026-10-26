"use client";

import { useState } from "react";

export type ChartTone = "primary" | "success" | "warning" | "danger" | "info" | "neutral";

const COLORES: Record<ChartTone, string> = {
  primary: "var(--color-primary)",
  success: "var(--color-success)",
  warning: "var(--color-warning)",
  danger: "var(--color-danger)",
  info: "var(--color-info)",
  neutral: "var(--color-muted)",
};

const VIEW_W = 320;

export interface BarDato {
  label: string;
  value: number;
}

export interface BarChartProps {
  data: BarDato[];
  tone?: ChartTone;
  formatValor?: (valor: number) => string;
  ariaLabel: string;
  height?: number;
}

/** Gráfico de barras verticales en SVG puro (sin dependencias). */
export function BarChart({
  data,
  tone = "primary",
  formatValor,
  ariaLabel,
  height = 150,
}: BarChartProps) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const padTop = 14;
  const padBottom = 22;
  const padLeft = formatValor ? 42 : 8;
  const padRight = 8;
  const areaW = VIEW_W - padLeft - padRight;
  const areaH = height - padTop - padBottom;
  const n = data.length || 1;
  const gap = Math.max(2, Math.min(6, areaW / (n * 3)));
  const barW = Math.min(48, Math.max(2, (areaW - gap * (n + 1)) / n));
  const anchoTotal = barW * n + gap * (n + 1);
  const offset = padLeft + Math.max(0, (areaW - anchoTotal) / 2);
  const mostrarTodas = data.length <= 7;

  return (
    <svg
      viewBox={`0 0 ${VIEW_W} ${height}`}
      className="h-auto w-full"
      role="img"
      aria-label={ariaLabel}
    >
      {[0, 0.5, 1].map((f) => {
        const y = padTop + areaH * (1 - f);
        const valorTick = max * f;
        const textoTick = formatValor ? formatValor(valorTick) : String(Math.round(valorTick));
        return (
          <g key={f}>
            <line
              x1={padLeft}
              x2={VIEW_W - padRight}
              y1={y}
              y2={y}
              style={{ stroke: "var(--color-border)" }}
              strokeWidth={1}
              strokeDasharray={f === 0 ? undefined : "3 3"}
            />
            {formatValor ? (
              <text
                x={padLeft - 4}
                y={y + 3}
                textAnchor="end"
                style={{ fill: "var(--color-muted)", fontSize: 8 }}
              >
                {textoTick}
              </text>
            ) : null}
          </g>
        );
      })}

      {data.map((d, i) => {
        const h = (d.value / max) * areaH;
        const x = offset + gap + i * (barW + gap);
        const y = padTop + areaH - h;
        return (
          <g key={`${d.label}-${i}`}>
            <rect
              x={x}
              y={y}
              width={barW}
              height={Math.max(h, d.value > 0 ? 2 : 0)}
              rx={2}
              style={{ fill: COLORES[tone] }}
            />
            {mostrarTodas || i === 0 || i === data.length - 1 ? (
              <text
                x={x + barW / 2}
                y={height - 6}
                textAnchor="middle"
                style={{ fill: "var(--color-muted)", fontSize: 9 }}
              >
                {d.label.length > 7 ? `${d.label.slice(0, 6)}…` : d.label}
              </text>
            ) : null}
          </g>
        );
      })}
    </svg>
  );
}

export interface Serie {
  label: string;
  color: ChartTone;
  values: number[];
}

export interface LineChartProps {
  labels: string[];
  series: Serie[];
  formatValor?: (valor: number) => string;
  ariaLabel: string;
  height?: number;
}

/** Gráfico de líneas/área multi-serie en SVG puro (sin dependencias). */
export function LineChart({
  labels,
  series,
  formatValor,
  ariaLabel,
  height = 160,
}: LineChartProps) {
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);

  const max = Math.max(1, ...series.flatMap((s) => s.values));
  const padTop = 14;
  const padBottom = 22;
  const padLeft = formatValor ? 42 : 8;
  const padRight = 8;
  const areaW = VIEW_W - padLeft - padRight;
  const areaH = height - padTop - padBottom;
  const n = labels.length;
  const x = (i: number) => (n <= 1 ? padLeft + areaW / 2 : padLeft + (i / (n - 1)) * areaW);
  const y = (v: number) => padTop + areaH * (1 - v / max);

  const activeIndex = hoverIndex !== null && hoverIndex >= 0 && hoverIndex < n ? hoverIndex : null;
  const activeX = activeIndex !== null ? x(activeIndex) : null;

  // Dimensiones del tooltip flotante
  const tooltipW = 90;
  const tooltipH = 16 + series.length * 12;
  const tooltipX =
    activeX !== null
      ? activeX + tooltipW + 8 > VIEW_W
        ? activeX - tooltipW - 6
        : activeX + 6
      : 0;
  const tooltipY = Math.max(padTop + 2, Math.min(padTop + areaH - tooltipH, 12));

  return (
    <div className="flex flex-col gap-2">
      <div className="relative">
        <svg
          viewBox={`0 0 ${VIEW_W} ${height}`}
          className="h-auto w-full touch-pan-x select-none"
          role="img"
          aria-label={ariaLabel}
          onPointerMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            if (rect.width === 0 || n <= 0) return;
            const clientX = e.clientX - rect.left;
            const svgX = (clientX / rect.width) * VIEW_W;
            if (n <= 1) {
              setHoverIndex(0);
              return;
            }
            const relX = svgX - padLeft;
            const rawIdx = Math.round((relX / areaW) * (n - 1));
            const clamped = Math.max(0, Math.min(n - 1, rawIdx));
            setHoverIndex(clamped);
          }}
          onPointerLeave={() => setHoverIndex(null)}
        >
          {[0, 0.5, 1].map((f) => {
            const gy = padTop + areaH * (1 - f);
            const valorTick = max * f;
            const textoTick = formatValor ? formatValor(valorTick) : String(Math.round(valorTick));
            return (
              <g key={f}>
                <line
                  x1={padLeft}
                  x2={VIEW_W - padRight}
                  y1={gy}
                  y2={gy}
                  style={{ stroke: "var(--color-border)" }}
                  strokeWidth={1}
                  strokeDasharray={f === 0 ? undefined : "3 3"}
                />
                {formatValor ? (
                  <text
                    x={padLeft - 4}
                    y={gy + 3}
                    textAnchor="end"
                    style={{ fill: "var(--color-muted)", fontSize: 8 }}
                  >
                    {textoTick}
                  </text>
                ) : null}
              </g>
            );
          })}

          {series.map((s) => {
            const puntos = s.values.map((v, i) => `${x(i)},${y(v)}`).join(" ");
            const area = `M ${x(0)},${y(0)} L ${s.values
              .map((v, i) => `${x(i)},${y(v)}`)
              .join(" L ")} L ${x(s.values.length - 1)},${y(0)} Z`;
            return (
              <g key={s.label}>
                <path d={area} style={{ fill: COLORES[s.color] }} fillOpacity={0.12} />
                <polyline
                  points={puntos}
                  fill="none"
                  style={{ stroke: COLORES[s.color] }}
                  strokeWidth={2}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
                {s.values.map((v, i) => (
                  <circle
                    key={i}
                    cx={x(i)}
                    cy={y(v)}
                    r={activeIndex === i ? 4 : 2.5}
                    style={{ fill: COLORES[s.color] }}
                    stroke={activeIndex === i ? "var(--color-surface, #ffffff)" : undefined}
                    strokeWidth={activeIndex === i ? 1.5 : 0}
                  />
                ))}
              </g>
            );
          })}

          {/* Línea guía y tooltip activo al interactuar */}
          {activeIndex !== null && activeX !== null && (
            <g pointerEvents="none">
              <line
                x1={activeX}
                x2={activeX}
                y1={padTop}
                y2={padTop + areaH}
                style={{ stroke: "var(--color-primary)" }}
                strokeWidth={1}
                strokeDasharray="2 2"
                opacity={0.7}
              />

              {/* Fondo del tooltip */}
              <rect
                x={tooltipX}
                y={tooltipY}
                width={tooltipW}
                height={tooltipH}
                rx={5}
                className="fill-surface stroke-border"
                strokeWidth={1}
                style={{ filter: "drop-shadow(0 2px 5px rgba(0,0,0,0.12))" }}
              />

              {/* Encabezado: Fecha / Etiqueta */}
              <text
                x={tooltipX + 6}
                y={tooltipY + 11}
                className="fill-foreground font-semibold"
                style={{ fontSize: 7.5 }}
              >
                {labels[activeIndex]}
              </text>

              {/* Valores de las series */}
              {series.map((s, idx) => {
                const val = s.values[activeIndex] ?? 0;
                const formatted = formatValor ? formatValor(val) : String(val);
                const itemY = tooltipY + 22 + idx * 11;
                return (
                  <g key={s.label}>
                    <circle cx={tooltipX + 9} cy={itemY - 2.5} r={2} style={{ fill: COLORES[s.color] }} />
                    <text
                      x={tooltipX + 15}
                      y={itemY}
                      className="fill-muted"
                      style={{ fontSize: 6.8 }}
                    >
                      {s.label.slice(0, 10)}: <tspan className="fill-foreground font-bold">{formatted}</tspan>
                    </text>
                  </g>
                );
              })}
            </g>
          )}

          {labels.map((label, i) =>
            i === 0 || i === n - 1 || (n <= 7 && i % Math.ceil(n / 6) === 0) ? (
              <text
                key={`${label}-${i}`}
                x={x(i)}
                y={height - 6}
                textAnchor={i === 0 ? "start" : i === n - 1 ? "end" : "middle"}
                style={{ fill: activeIndex === i ? "var(--color-primary)" : "var(--color-muted)", fontSize: 9 }}
                className={activeIndex === i ? "font-bold" : undefined}
              >
                {label}
              </text>
            ) : null,
          )}
        </svg>
      </div>

      <ul className="flex flex-wrap items-center gap-x-4 gap-y-1">
        {series.map((s) => (
          <li key={s.label} className="flex items-center gap-1.5 text-xs text-muted">
            <span
              aria-hidden
              className="h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: COLORES[s.color] }}
            />
            {s.label}
          </li>
        ))}
      </ul>
    </div>
  );
}
