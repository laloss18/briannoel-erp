# Baseline previo a refactor/v2 (2026-11-07)

Rama: `refactor/v2` (sobre `master` + cambios sin commitear de Fase 2).

| Verificación | Resultado |
|---|---|
| `npm run lint` | OK, 0 errores y 0 advertencias |
| `npm run build` | OK (Next 16.4.3, webpack, 20 rutas) |
| `npm run typecheck` | OK |
| `npm test` | OK, 92 archivos y 375 tests |
| `npm run test:e2e` | 55 OK, **4 fallan (ya fallaban antes del refactor)** |

## E2E que fallan en el baseline
1. `e2e/frontend-navigation.spec.ts:66`: flujo móvil 375×812 con barra inferior y targets táctiles.
2. `e2e/journeys/02-gestion-pedidos.spec.ts:5`: UJ-02 Happy Path.
3. `e2e/journeys/02-gestion-pedidos.spec.ts:85`: CB-02.2 Venta a contado y crédito.
4. `e2e/offline-sync.spec.ts:5`: no encuentra `a[href="/pedidos/nuevo"]`.

Los fallos 2 a 4 apuntan al acceso a "Nuevo pedido" (posiblemente el FAB o el menú contextual). Hay que diagnosticarlos antes de refactorizar `/pedidos`.

## Archivos más grandes (candidatos)
mock-provider.ts 70 KB · kpis/page.tsx 45 KB · payment-form.tsx 32 KB · domain/kpis.ts 31 KB · pedidos/[id]/page.tsx 31 KB · cobros/page.tsx 29 KB · pedidos/page.tsx 27 KB · clientes/page.tsx 24 KB · nominas/page.tsx 24 KB · offline-provider.ts 24 KB · stock/page.tsx 23 KB · portfolio-pdf.ts 23 KB.
