# SDD ledger — plan: docs/superpowers/plans/2026-10-22-desktop-kpis-mock180d-and-receipts.md

## Pre-flight & Setup
- Plan: `docs/superpowers/plans/2026-10-22-desktop-kpis-mock180d-and-receipts.md`
- Worktree verification: verified, clean workspace root
- Scope: Layout Desktop, Recibos de Pago (`REC-XXXXX`), Desglose por Canal, Escalas en Gráficos, Cartera Vencida sin solapamiento, Actividad Gerencial, Mock de 180 días (>40 zonas, ~30 cajas/día).

## Tasks Progress

### Task 1: Desktop Layout & Sidebar Navigation
- Status: Complete
- Changes:
  - `components/app/side-nav.tsx`: Increased width from `w-60` to `w-64`, added independent scroll to nav (`overflow-y-auto px-3 py-2`), larger comfortable font size (`text-[15px]`, `min-h-12`), pinned profile block with `shrink-0` to eliminate cutoff at the bottom.
  - `components/app/app-shell.tsx`: Upgraded main container max-width to `max-w-7xl`.

### Task 2: Payment Receipt Identifier (`numero_recibo`)
- Status: Complete
- Changes:
  - `types/index.ts`: Added `numero_recibo?: string | null;` to `Cobro`.
  - `lib/data/provider.ts`: Added `numero_recibo?: string | null;` to `CobroInput`.
  - `lib/data/mock-provider.ts`: Assigned sequential `numero_recibo: input.numero_recibo || \`REC-\${String(this.cobros.length + 1).padStart(5, "0")}\``.
  - `app/(app)/cobros/page.tsx`: Added receipt pill badge `<Badge tone="neutral" className="font-mono text-xs font-bold text-primary bg-primary-soft px-2 py-0.5 rounded-md shrink-0">{c.numero_recibo || \`REC-\${idCorto(c.id)}\`}</Badge>` on each cobro card and added `numero_recibo` matching to search filter.

### Task 3: Chart Scales & Guideline Gridlines + Horizontal Bar Ranking for Cartera Vencida
- Status: Complete
- Changes:
  - `components/ui/chart.tsx`: Added left Y-axis numeric scale marks (`max`, `max / 2`, `0`), formatted with `formatValor`, along with guideline lines on both `BarChart` and `LineChart`.
  - `components/ui/chart.test.tsx`: Created unit test suite verifying scale lines and accessibility.
  - `app/(app)/kpis/page.tsx`: Replaced Cartera Vencida vertical BarChart with a horizontal ranking bar list showing full zone names, exact USD amounts, and proportional bars, permanently resolving label collisions.

### Task 4: Channel Breakdown KPI Card (`DesgloseCanalesCard`)
- Status: Complete
- Changes:
  - `components/kpis/desglose-canales-card.tsx`: Created component computing total USD, original currency amounts (Bs.), transaction counts, multi-segment proportional distribution bar, and bank verification rate badges.
  - `components/kpis/desglose-canales-card.test.tsx`: Created unit tests verifying math and rendering.
  - `app/(app)/kpis/page.tsx`: Integrated `<DesgloseCanalesCard cobros={cobrosPeriodo} />` for authorized roles (`!esPromotor`).

### Task 5: Responsive Cohort Table (`CohortAnalysisTable`)
- Status: Complete
- Changes:
  - `components/kpis/cohort-analysis-table.tsx`: Preserved complete desktop/tablet table (`hidden md:block`) and added ergonomic stacked card view for mobile (`md:hidden`) with progress bars, status badges, and key metrics.
  - `components/kpis/cohort-analysis-table.test.tsx`: Updated tests to verify both desktop and mobile views.

### Task 6: Management Activity for Owner/Admin
- Status: Complete
- Changes:
  - `app/(app)/kpis/page.tsx`: Added `esGerencia` block in "Mi actividad" displaying consolidated daily sales dispatched and daily collections received.

### Task 7: 180-Day Massive Deterministic Simulation Data
- Status: Complete
- Changes:
  - `data/mocks.ts`:
    - 44 geographic zones (22 in Carabobo + 22 in Aragua).
    - 68 realistic commercial clients across all zones.
    - 180 days simulation (~130 workdays, ~30 boxes/day on average, ~150 boxes/week, 10–18 boxes/day per promoter Ana & Gabriela).
    - 40% contado / 60% crédito, recargo por mora 16% on overdue orders >15 days vencidos.
    - ~1,000 orders and cobros with sequential `numero_recibo` (`REC-00001` to `REC-XXXXX`).

### Task 8: Global Verification
- Status: Complete
- Tests: 16 passed test files, 46 passed tests (`npm test`).
- Typecheck: 0 errors (`npm run typecheck`).
- Lint: 0 errors, 0 warnings (`npm run lint`).
- Build: Production build succeeded for all 15 routes (`npm run build`).
