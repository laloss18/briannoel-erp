# Baseline Actualizado (2026-12-01)

> Sustituye al baseline previo del `2026-11-07` (`refactor/v2`). Ver el detalle completo de deriva y hallazgos en [`2026-11-28_DRIFT_REPORT.md`](2026-11-28_DRIFT_REPORT.md).

| Verificación | Resultado (`2026-12-01`) | Notas |
|---|---|---|
| `npm run lint` | ✅ OK (0 errores, 0 advertencias) | ESLint 10 (`eslint-config-next 16.4.6`) |
| `npm run typecheck` | ✅ OK (0 errores) | TypeScript `^6.0.3` |
| `npm test` | ⚠️ 105/106 archivos (574/575 tests) | Falla `tests/unit/domain/cashflow.test.ts:247` (dependencia de fecha frente a `2026-12-01`) |
| `npm run build` | ✅ OK (Next.js `16.4.6`, webpack, 20 rutas) | Verificado en suite previa al cierre documental |
| `npm run test:e2e` | ⚠️ 59 specs existentes (no re-ejecutados en esta auditoría) | Faltan specs dedicados para `UJ-07` (`/mas/flujo-efectivo`) y `UJ-08` (`/mas/nominas`) |
