# Reporte de Deriva Documental y Fallos Conocidos (EGM Drift Report)

> **Auditoría inicial:** 2026-12-01 (baseline del plan 2026-11-28)
> **Cierre técnico y re-verificación:** 2026-12-07 (Fase de Refactorización, Optimización y Endurecimiento Productivo)

## Estado de Cierre (`2026-12-07`) — ✅ Resuelto para Producción

Todas las fallas críticas/altas de código y las brechas documentales listadas abajo fueron corregidas y verificadas:
- **Integridad Financiera y Dominio:** Corregido doble descuento en devoluciones (`lib/data/mock/stock.ts`), eliminado doble débito de `cajas_cuentas.saldo_actual_*` y fallbacks hardcodeados a tasa `40` (`mock/stock.ts`, `mock/payroll.ts`, `mock/cashflow.ts`, `supabase/payroll.ts`, `supabase/stock.ts`), excluidos pedidos `cerrado`/`cancelado` de recargo por mora y factorizado `saldo_condonado_usd` en KPIs/mora (`mock/orders.ts`, `kpis/aging.ts`, `kpis/executive.ts`), reconciliada la billetera `saldo_a_favor_usd` al editar/borrar cobros + tasa USD en pagos EUR (`mock/payments.ts`), y repuesto stock de vehículo en cancelación post-entrega.
- **Arquitectura, Sync y Caché:** Modularizados `SupabaseOfflineProvider` (`lib/data/supabase/*`) y `lib/sync/mappers/*` (28 entidades incl. `arqueo_almacen`), agregado `lib/domain/runtime-store.ts`, `MemoryCache` SWR (LRU 150) + warmup por rol, Serwist diferenciado (`app/sw.ts`) y exclusión total de `@/data/mocks` del bundle de producción vía `lib/data/empty-provider.ts` + Webpack alias (ADR-47).
- **Base de Datos Supabase (`0001`–`0012`):** 30 tablas, 6 roles (`almacen` incluido), limpieza operacional completa y migración `0012_production_hardening.sql` verificada con **0 hallazgos** en asesores de seguridad y rendimiento (`auth_rls_initplan`, `multiple_permissive_policies`, `search_path`).
- **Navegación Tablet y Ergonomía UI:** `FloatingActionButton` (`lg:hidden`), `Modal` con `useBodyScrollLock`, botón cerrar `44×44px` y prop `title` estandarizada en inglés, sin shims en runtime, lazy-loading en modales/paneles pesados y rutas planas (`/ajustes`, `/flujo-efectivo`, `/nominas`, `/productos`, `/zonas`, `/usuarios`, `/perfil`).
- **Puertas de Verificación (`2026-12-07`):**
  - `pnpm run lint`: ✅ 0 errores, 0 advertencias
  - `pnpm run typecheck`: ✅ 0 errores (`TypeScript ^6.0.3`)
  - `pnpm test`: ✅ **118/118 archivos, 640/640 tests pasan**
  - Inventario vigente: **30 rutas** (`app/`), **44 módulos** en `components/ui/`, **28 colecciones** en IndexedDB (`lib/data/offline/types.ts`), **30 tablas** SQL (`0001`–`0012`).

---

### Historial de Auditoría Inicial (`2026-12-01`)

> **Dirección de verdad:** Código actual → Documentación (sin modificaciones de código en esa fase).
> **Estado de verificación técnica (`2026-12-01`):**
> - `npm run lint`: ✅ 0 errores, 0 advertencias
> - `npm run typecheck`: ✅ 0 errores (`TypeScript ^6.0.3`)
> - `npm test`: ⚠️ 105/106 archivos pasan (574/575 tests; 1 fallo en `tests/unit/domain/cashflow.test.ts:247`)
> - Inventario inicial: **20 rutas** (`app/`), **42 archivos** en `components/ui/`, **22 colecciones** en IndexedDB (`lib/data/offline/db.ts`), **26 tablas** SQL (`supabase/migrations/0001_schema.sql`).

---

## Parte I — Deriva Documental (Resuelta / A Resolver en Fase 4)

Estas discrepancias reflejan funcionalidades que **ya operan en la app** o parámetros que evolucionaron en el código, pero cuya documentación estaba desfasada o duplicada:

### A. Directrices, Stack y Sistema Visual
1. **Versiones y scripts (`AGENTS.md`, `UX_Design_Brief.md`, `README.md` vs `package.json`):**
   - `package.json` usa `next: 16.4.6`, `react: 19.3.1`, `typescript: ^6.0.3`, `vitest: ^5.1.0`, `eslint: ^10.15.0`, e incluye `start`, `test:visual` y `lan` (con `pnpm` en `scripts/dev.js` y `scripts/start-lan.js`).
   - `AGENTS.md` reportaba `Next.js 16.4.3`, `TypeScript 5.9.3` y `91 suites / 375 tests`; `README.md` reportaba `58 suites / 224 tests` y `16 tablas`; `baseline-2026-11.md` reportaba estado previo a `refactor/v2` (`92 archivos / 375 tests`, 4 fallos E2E).
2. **Paleta, bordes, radios y tipografía obsoletos en `UX_Design_Brief.md`:**
   - `UX_Design_Brief.md` §2–§3 conservaba la paleta slate/azul antigua (`#f4f6fb`, `#2563eb`), "sin bordes" y radios `22px`/`14px`, mientras `app/globals.css` y `DESIGN.md` implementan **Neo-Fintech Editorial Cálido** (`#f7f6f2`, `#3730a3`, `#0d6e4f`, bordes `1px`, `Geist` / `Geist Mono`, radios `16px`/`10px`/`24px`).
3. **Inconsistencias internas en `DESIGN.md` y `.antigravity/rules.md`:**
   - `DESIGN.md` saltaba de `## 6` a `## 8`, citaba una excepción `text-[11px]`/`text-[10px]` ya eliminada en `badge.tsx`/`pill.tsx` (`>= 12px` forzado por `style-guard.test.ts`), describía sombras multi-capa en §4.2 distintas a `app/globals.css` (§8), omitía `--shadow-popover` y ~15 primitivos reales de `components/ui/`, y tipaba `HeroAmountDisplay.currencySymbol` como `"$" | "Bs"` cuando es `string`.
   - `.antigravity/rules.md` citaba `Chip`, `Modal`, `Popover`, `Select` genéricos sin reflejar que `Select`/`Textarea` viven en `components/ui/input.tsx` ni listar los primitivos Fintech reales (`Pill`, `CapsuleToggle`, `HeroAmountDisplay`, `Stepper`, `SheetDrawer`, `NumericKeypad`, `DataLedgerTable`, `CompactFieldRow`, `AttributeChipRow`, `ViewModeToggle`).
4. **Navegación y Breakpoints (`UX_Design_Brief.md` vs `components/app/*`):**
   - `UX_Design_Brief.md` §6 seguía mencionando una barra inferior (`bottom tab bar`) que fue reemplazada por `MobileDrawerNav` + `FloatingActionButton`.
   - `SideNav` (`components/app/side-nav.tsx:27`) y `AppHeader` (`components/app/header.tsx:63`) cambian a escritorio en `lg:` (`>= 1024px`), no `md:` (`768px`).
   - `AppHeader` (`components/app/header.tsx:82-91`) incluye conmutador `$ USD / € EUR` no documentado; `OfflineBadge` usa iconos Lucide y etiquetas limpias sin emojis.

### B. Producto, Reglas de Negocio y Journeys
1. **Ventana de inactividad de clientes:** `lib/domain/customers.ts:17` (`CUSTOMER_INACTIVITY_DAYS = 15`) y `0003_cron.sql:62-82` usan **15 días** (vs 7 días en PRD/TRD/Schema/User_Journeys).
2. **Reactivación de clientes:** `lib/domain/kpis/executive.ts:47-56` exige `inactiveDays > 15` (vs "sin importar el tiempo" en `DECISIONES.md` ADR-28 #1).
3. **Métrica BPP en código vs ADR-31:** `lib/domain/kpis/bpp.ts:73-75,160-161` y `components/kpis/cohort-analysis-table.tsx:71,86` calculan y etiquetan `BPP ($/ped.)` como `cobrado / pedidos` (ticket cobrado por pedido), en lugar de índice % (`cobrado / facturado × 100`).
4. **Permiso de entrega para `cobrador`:** `lib/domain/permissions.ts:146-148` (`canDeliverOrder`) permite que `cobrador` entregue pedidos (vs ❌ en PRD §2.1 y UJ-06).
5. **Visibilidad de `/kpis` para `promotor` en menú:** `lib/utils/navigation.ts:39` y `components/app/mobile-drawer-nav.tsx:63` muestran `/kpis` a todos los roles incluyendo `promotor`.
6. **Teléfono venezolano (`+58`):** `lib/domain/customer-validation.ts:28-34` y `e2e/journeys/01-captacion-clientes.spec.ts:88-96` rechazan explícitamente `+58`/`0058` y exigen 11 dígitos nacionales iniciando en `0`.
7. **Cierre manual con umbral residual:** `lib/data/mock/orders.ts:478-489` y `manual-close-order-modal.tsx:53-55` permiten superar el umbral (`$1.00`) marcando `asumir_perdida` con motivo obligatorio.
8. **Deriva interna en `DECISIONES.md` y `User_Journeys.md`:** Referencias residuales a 15 días de mora (ADR-18/N-7/N-20/CB-03.1 vs 6 días en ADR-34/`config.ts`), estados legacy (`rechazado`, `pagado_parcial`, `pagado_total`, `devuelto` en ADR-06/N-11/CB-02.1/README) y conversión contado→crédito sin recálculo (ADR-30 #3 vs ADR-33/`orders.ts`).
9. **Cobertura E2E:** Faltan specs E2E dedicados para `UJ-07` (`/mas/flujo-efectivo`) y `UJ-08` (`/mas/nominas`).

### C. Arquitectura, Esquema y Sync
1. **Conteo de tablas y colecciones:** SQL (`0001_schema.sql`) define **26 tablas**; IndexedDB (`lib/data/offline/types.ts`) define **22 colecciones** (`MutationEntity`). `TRD.md` decía 21 tablas / 20 colecciones; `README.md` decía 16 tablas; `Backend_Schema.md` omitía las 4 tablas de tesorería/CxP en su sección de RLS aunque sí existen en `0002_rls.sql`.
2. **Backend `/v1` vs Provider Local:** No existe servidor Node/Express `/v1` ni cliente `@supabase/supabase-js` en el repo; la app opera 100% con `IndexedDbDataProvider` sobre `MockDataProvider` (`lib/data/index.ts:21-30`).
3. **`pg_cron` incompleto:** `0003_cron.sql` define 4 funciones sin `recomputar_kpis` ni llamadas `cron.schedule(...)`.

---

## Parte II — Fallos, Inconsistencias y Riesgos en Código (Backlog Técnico)

> [!WARNING]
> Los siguientes hallazgos corresponden a **bugs reales, riesgos de integridad de datos o brechas de seguridad** detectados en el código fuente actual. No se han modificado en esta fase documental y quedan priorizados para su corrección.

### 🔴 Críticos / Altos (Integridad Financiera, Seguridad y Navegación)

1. **Doble descuento en devoluciones (`lib/data/mock/stock.ts:82-84`)**
   - `createDevolucionInState` calcula `totalUsd - pedido.descuento_usd - pedido.monto_pagado_usd`, pero `pedido.monto_total_usd` ya incluye el descuento restado. Además ignora `saldo_condonado_usd` y transiciona devoluciones 100% de pedidos entregados a `"cerrado"` en lugar de `"cancelado"` (L85-90).
2. **Doble débito en saldo de cajas + tasa `40` hardcodeada (`lib/data/mock/stock.ts:157-166`, `lib/data/mock/payroll.ts:46-64`, `lib/data/mock/cashflow.ts:93`)**
   - `createDevolucionInState` y `applyOutflowToAccount` insertan un movimiento `"aprobado"` en `flujo_caja_movimientos` **y además** restan directamente `caja.saldo_actual_usd` / `saldo_actual_ves`. Como `calculateAccountBalances` (`lib/domain/cashflow.ts:291-387`) suma todos los movimientos aprobados sobre el saldo de la cuenta, el egreso se descuenta **dos veces**.
   - Varios fallbacks de tasa usan `40` hardcodeado en lugar de la tasa vigente.
3. **Recargo de mora aplicado a pedidos cerrados manualmente (`lib/data/mock/orders.ts:112-140, 198-206`)**
   - `actualizarPedidosInState` y `aplicarRecargoMoraInState` no excluyen pedidos en `estado === "cerrado"` ni consideran `saldo_condonado_usd`, pudiendo reabrir un pedido cerrado con condonación residual y cargarle 16% de mora.
4. **Billetera (`saldo_a_favor_usd`) sin reversión al editar/borrar cobro + fallo de conversión EUR (`lib/data/mock/payments.ts:100-211`)**
   - `updateCobroInState` y `deleteCobroInState` no revierten el `excedente` acreditado en `clientes.saldo_a_favor_usd` por `createCobroInState`.
   - `updateCobroInState` (L119) llama `convertPaymentToUsd(input.monto, input.moneda, tasa)` sin pasar `usdReferenceRate`, calculando mal `monto_usd` al editar pagos en `EUR`.
5. **Sync Engine descarta mutaciones offline y faltan colas en `IndexedDbDataProvider`**
   - `SyncEngine.sincronizar()` (`lib/sync/sync-engine.ts:75-149`) no envía mutaciones a ningún backend y ejecuta `dequeuePending`, descartando la cola local; `IndexedDbDataProvider` tampoco sobreescribe `sincronizar()`, y el store `blobs` (`lib/data/offline/db.ts:52-54`) no tiene implementación de subida/limpieza.
   - `verificarCobro` y `verificarCobrosLote` (`lib/data/offline-provider.ts:435-461`) no llaman `enqueuePending`.
   - `deleteCajaCuenta` (`L592`) y `deleteFlujoCajaMovimiento` (`L675`) sobreescriben el registro completo en `synced` con `{ id }`, perdiendo todos sus campos.
6. **Navegación rota en Tablets (`768px–1023px`) (`components/app/*`)**
   - `SideNav` (`side-nav.tsx:27`) se oculta debajo de `lg:` (`1024px`) y `AppHeader` (`header.tsx:63`) muestra el botón hamburguesa debajo de `lg:`, pero `MobileDrawerNav` (`mobile-drawer-nav.tsx:105`) y `FloatingActionButton` (`floating-action-button.tsx:438,447,492`) usan `md:hidden` (`768px`). En tablets (`768–1023px`), el drawer queda invisible bloqueando el scroll y el FAB desaparece.
7. **Brechas de seguridad en RLS (`supabase/migrations/0002_rls.sql`) y sesión local**
   - `read_pedido_detalles` (`L261`) usa `USING (true)`, exponiendo precios y subtotales a `promotor` y pedidos ajenos a `cobrador`.
   - `pedidos_insert_by_role` / `pedidos_update_by_role` (`L120, L127, L131`) permiten a `cobrador` insertar/actualizar cualquier pedido sin restringir a `cobrador_asignado_id = auth.uid()` y `deuda_estado = 'vencido'`.
   - `profiles_read_self` (`L53`) da lectura total de `profiles` a `supervisor` (contradice `Backend_Schema.md`).
   - `lib/session/session-store.ts:3-56` almacena el perfil completo (incluido `role`) sin firma en `localStorage`.

### 🟡 Medios (Lógica de Dominio, Desajuste SQL↔TS y Tests)

8. **Test unitario fallando por fecha hardcodeada (`tests/unit/domain/cashflow.test.ts:247`)**
   - `calculates accounts payable balances and transitions status properly` espera `"pendiente"` pero recibe `"vencido"` al correr después de la fecha del fixture (`2026-12-01`).
9. **KPIs ignoran `saldo_condonado_usd` (`lib/domain/kpis/aging.ts:113,197`, `executive.ts:153`)**
   - Calculan saldo como `monto_total_usd - paidAmount` en lugar de `getPendingBalanceUsd(order)`, manteniendo pedidos cerrados manualmente en alertas preventivas y tasa de mora.
10. **Cancelación de pedido entregado no repone stock de vehículo (`lib/data/mock/orders.ts:420-443`) y Score penaliza toda cancelación (`lib/domain/credit-score.ts:35`)**
    - Transicionar de `entregado` → `cancelado` no devuelve inventario a `stock_vehiculo`.
    - `cambiarEstadoPedidoInState` al entregar tampoco valida `stock >= cantidad` a nivel de provider (permitiendo stock negativo).
    - `calculateCreditScore` resta `-5` pts por cualquier pedido `cancelado`, incluso sin `motivo_rechazo`.
11. **Nómina: `daily_rate` sin implementar y desajuste de cohorte en `calculatePeriodBppRate` (`lib/domain/payroll.ts:256,317,519-547`)**
    - `"daily_rate"` en `ProfileCompensationConfig` siempre produce `$0`.
    - `calculatePeriodBppRate` divide todos los cobros verificados del período entre el total de pedidos entregados en el período sin cruzar si los cobros pertenecen a esa cohorte.
12. **Desajustes de columnas/enums entre `types/index.ts` y `0001_schema.sql`**
    - Faltan en TS o difieren en nombre/enum: `cobros.version` (ausente en SQL y TS), `cobros.cambio_usd`/`cambio_ves`/`lote_conciliacion_id` (en SQL, ausentes en TS), `kpis_diarios.tipo_kpi` (`'bpp'` en SQL, ausente en TS), `devoluciones` (`tipo_resolucion`, `destino_dinero`, `caja_cuenta_id`, `notas` en TS, ausentes en SQL), `cajas_cuentas` (`efectivo_eur`/`cuenta_eur` en SQL, `es_predeterminada`/`deleted_at` en TS), `cuentas_por_pagar` y `pagos_proveedores` (nombres de columna y estados distintos entre SQL y TS), `nominas_*` (varios campos de pagos parciales/overrides en TS sin columna en SQL).
13. **Umbral de cierre hardcodeado en UI (`app/(app)/pedidos/[id]/page.tsx:189`)**
    - Usa `const closeThreshold = 1.0;` en lugar de leer `config.umbralCierreManualUsd`.

### 🟢 Bajos (Ergonomía UI, Guardrails y Cobertura)

14. **Targets táctiles `< 44×44px` en UI:** Botón cerrar de `SheetDrawer` (`32×32px`) y `Modal` (`40×40px`), `Stepper size="sm"` (`36×36px`), `CapsuleToggle` (`32px`/`36px`), `Button size="compact"` (`36px`).
15. **`<Modal>` sin `useBodyScrollLock` (`components/ui/modal.tsx`):** A diferencia de `SheetDrawer`, permite scroll del fondo en móvil.
16. **Colores crudos puntuales y cobertura parcial de `style-guard.test.ts`:** `app/globals.css:266` (`#1e293b` en `@media print`), `numeric-keypad.tsx:102,219` (`text-white`), y `style-guard.test.ts` que solo audita tipografía `>= 12px` en una lista fija (`AUDITED_TYPOGRAPHY_FILES`) en lugar de todos los archivos `components/ui/*`.
17. **Gesto oculto (long-press 550ms) en conciliación por lotes (`/cobros`):** Contradice la regla de cero gestos ocultos (aunque está validado en E2E).
