# AGENTS.md — Instrucciones Maestras para Agentes IA (OpenCode, Claude, Cursor, Antigravity)

> **Índice Maestro y Fuente de Reglas Transversales.** Define el stack real, la jerarquía documental, las reglas críticas de negocio y los comandos de verificación. Para detalles visuales o de esquema, consulta el documento soberano correspondiente.

## Qué es este proyecto

ERP PWA **offline-first** para venta de campo en ruta en Venezuela (crédito + contado, multi-moneda con **USD como moneda referencial**). Uso interno de la empresa. Producto base: *"Galletas Trigo de Oro 90g"* (catálogo editable en `/productos`, cantidad variable por pedido).

La app Next.js soporta **modo producción conectado a Supabase** (`NEXT_PUBLIC_DATA_MODE=supabase` con `SupabaseOfflineProvider` modularizado en `lib/data/supabase/*`, Auth real y excluyendo `@/data/mocks` del bundle mediante alias de Webpack a `lib/data/empty-provider.ts`) y **modo local/pruebas** (`IndexedDbDataProvider` sobre `MockDataProvider` con `lib/domain/*` como autoridad de dominio en memoria).

## Documentos pilares (Jerarquía de Verdad)

| Documento | Autoridad y Alcance |
|-----------|---------------------|
| [`docs/architecture/Backend_Schema.md`](docs/architecture/Backend_Schema.md) | **Manda en esquema y seguridad:** 30 tablas PostgreSQL (`supabase/migrations/0001`–`0012`), índices, RLS policies y jobs `pg_cron`. |
| [`docs/product/PRD.md`](docs/product/PRD.md) | **Manda en reglas de negocio:** alcance, 6 roles, historias de usuario, KPIs/BPP, flujos financieros y criterios de aceptación. |
| [`docs/decisions/DECISIONES.md`](docs/decisions/DECISIONES.md) | **El "por qué" transversal:** registro de decisiones arquitectónicas (ADR-01 a ADR-47). |
| [`docs/decisions/2026-11-28_DRIFT_REPORT.md`](docs/decisions/2026-11-28_DRIFT_REPORT.md) | **Auditoría y cierre técnico:** inventario histórico de deriva documental y resolución completa de fallos en código. |
| [`DESIGN.md`](DESIGN.md) | **Manda en sistema visual y UI:** paleta Neo-Fintech Editorial Cálido, tokens (`app/globals.css`), tipografía, geometría y catálogo de primitivos (`components/ui/`). |
| [`.antigravity/rules.md`](.antigravity/rules.md) | **Guardrails de frontend:** reglas obligatorias de tokens, primitivos y composición para agentes. |
| [`docs/product/UX_Design_Brief.md`](docs/product/UX_Design_Brief.md) | **Manda en ergonomía y flujos UX:** navegación, breakpoints, flujos de interacción en ruta y estados vacíos. |
| [`docs/product/User_Journeys.md`](docs/product/User_Journeys.md) | **Catálogo de pruebas y viajes:** 8 User Journeys, 24 Casos Borde y matriz E2E. |
| [`docs/architecture/TRD.md`](docs/architecture/TRD.md) | **Arquitectura técnica:** stack, provider offline (`IndexedDB`), caché SWR (`MemoryCache`), Serwist SW diferenciado y contrato `/v1`/Supabase. |

**Jerarquía de verdad:** `Backend_Schema.md` (esquema/seguridad) > `PRD.md` (negocio) > `DESIGN.md` / `UX_Design_Brief.md` (UI/UX) > `DECISIONES.md` (ADRs).

## Stack y Convenciones Unificadas

- **Frontend:** Next.js `16.4.6` (App Router, `--webpack` en build) + React `19.3.1` + TypeScript `^6.0.3` + Tailwind CSS `v4.3.5`
- **PWA / Offline y Caché:** **Serwist** (`@serwist/next` con políticas diferenciadas: `NetworkOnly` para Supabase/API/Auth, `CacheFirst` para assets `/_next/static/*`, `NetworkFirst` 3s para navegación), `idb` (`briannoel-erp-v1`: `synced` con **28 colecciones**, `pending`, `blobs`), `MemoryCache` SWR (`lib/data/cache.ts`, max 150 entradas LRU) y warmup consciente de rol; LWW con `version` primario (ADR-40, ADR-47)
- **Backend / DB:** PostgreSQL vía Supabase (**30 tablas** en `supabase/migrations/0001`–`0012`), Auth (`/api/admin/users/*`), Storage (`evidencias`), `pg_cron` y endurecimiento productivo (ADR-46)
- **Código Interno en Inglés:** Funciones, variables, hooks, componentes, props (`Modal.title`), interfaces y comentarios en **inglés** (`components/*`, `lib/domain/*`, `lib/data/*`, `lib/hooks/*`, `lib/utils/*`, `lib/sync/*`)
- **UI y Rutas en Español:** Rutas principales (`/pedidos`, `/cobros`, `/clientes`, `/kpis`, `/stock`, `/flujo-efectivo`, `/nominas`, `/productos`, `/zonas`, `/usuarios`, `/ajustes`, `/perfil`, con redirects legacy `/mas/*`) y textos visibles siempre en **español**
- **Roles (ENUM):** `promotor`, `supervisor`, `cobrador`, `almacen`, `admin`, `owner` — siempre en español, `snake_case`
- **Campos DB:** `snake_case` (`metodo_pago`, `monto_total_usd`, `saldo_a_favor_usd`)
- **Estados de pedido:** `captado`, `evaluado`, `entregado`, `cerrado`, `cancelado` (ADR-38; condición financiera desacoplada en `deuda_estado`: `pendiente`, `pagando`, `vencido`, `pagado`)
- **Moneda y Reglas Financieras:** **USD referencial**; conmutador `$ USD / € EUR` en header y cálculo VES con tasa vigente (sin sigla "BCV"); descuento USD manual por pedido; **IVA incluido en el precio unitario** (ADR-26); **recargo por mora 16% único a los 6 días vencido (+21 días desde la entrega, ADR-34)**; **contado:** 3 días para pagar o convierte a crédito a 15 días con recálculo a precio crédito (ADR-30/ADR-33); **cierre manual con umbral residual:** `$1.00 USD` por defecto (`saldo_condonado_usd`, editable con motivo/pérdida asumida, ADR-38); **billetera:** `saldo_a_favor_usd` por sobrepago (ADR-39).
- **Módulos Integrados:** Hoja de Ruta / PDF Cartera Offline en `/cobros` (ADR-41), Flujo de Efectivo Multi-Caja en `/flujo-efectivo` (ADR-42), Nóminas Híbridas en `/nominas` (ADR-43), Premios y Concesiones Discrecionales en `/productos` y `/pedidos/[id]` (ADR-44), Arqueos de Almacén en `/stock` (ADR-45).

## Reglas críticas

1. **Cobros editables y borrables solo por `owner`/`admin`** — edición auditada (`editado_por`/`editado_en`) que invalida verificación; borrado por **soft-delete** (`deleted_at`) recalculando deuda (ADR-24, ADR-27).
2. **Dinero es server-authority:** `subtotal_usd`, `iva_usd`, `monto_total_usd`, `monto_pagado_usd` y `deuda_estado` se calculan en servidor/dominio, nunca editados directo por el cliente.
3. **IDs generados en cliente (UUID v4)** al crear registros offline; **soft-delete** (`deleted_at`) en entidades sincronizables.
4. **Fotos opcionales:** almacenadas cifradas en reposo (Supabase Storage + RLS + URL firmada). **No usar cifrado en el cliente.**
5. **Segregación por rol:** `promotor` no ve montos, BPP ni historial de cobros (sí `deuda_estado` sin montos, y su enlace `/kpis` en el menú solo muestra métricas de actividad); `cobrador` solo ve deudas vencidas asignadas al pedido (`pedidos.cobrador_asignado_id`, ADR-25); `owner` tiene acceso total.
6. **Plazo de crédito:** 15 días por defecto, configurable por cliente/pedido.
7. **Asistencia:** derivada de los pedidos registrados (sin check-in manual).
8. **Atribución explícita (ADR-32):** `owner`/`admin` eligen captador, supervisor de entrega y cobrador; `registrado_por` es solo el operador que digitó.
9. **Estándar Visual y Ergonomía:** Seguir [`DESIGN.md`](DESIGN.md) y [`.antigravity/rules.md`](.antigravity/rules.md) (solo modo claro editorial, doctrina no-monolítica, primitivos exclusivos de `components/ui/`, targets táctiles ≥ 44×44px).
10. **Planificación previa (`writing-plans`):** Estructurar plan detallado antes de implementar cambios multi-paso.

## Skills instaladas y Especialistas

En `.agents/skills/`:
- **Diseño & UI:** `responsive-design`, `mobile-principles`, `tailwind-4-docs`, `impeccable`, `frontend-ui-engineering`, `shadcn`, `ui-styling`, `ui-ux-pro-max`, `vercel-composition-patterns`, `form-design`, `microinteractions`, `emil-design-eng`, `ux-heuristics`.
- **Testing & Flujo:** `playwright-testing`, `playwright-cli`, `writing-plans`, `executing-plans`, `find-skills`.
- **Arquitectura & Backend:** `next-best-practices`, `next-dev-loop`, `vercel-react-best-practices`, `pwa-development`, `supabase`, `supabase-postgres-best-practices`, `nodejs-backend-patterns`, `github-actions`.
- **Especialistas The Agency:** `agency-data-visualization-engineer`, `agency-software-architect`, `agency-backend-architect`, `agency-database-optimizer`, `agency-realtime-collaboration-engineer`, `agency-code-reviewer`, `agency-codebase-archaeologist`, `agency-ai-generated-code-security-auditor`, `agency-performance-benchmarker`.

## Comandos y Verificación (`package.json`)

Orden de verificación antes de cerrar cambios: `Docs coherentes → typecheck → lint → test → build`.

```bash
pnpm run dev               # Next.js dev server en red local (0.0.0.0:3000)
pnpm run build             # Build de producción (next build --webpack, 30 rutas)
pnpm run start:lan         # Servidor de producción en red Wi-Fi (0.0.0.0:3000)
pnpm run lan               # pnpm run build + start:lan
pnpm run lint              # ESLint 10 (0 errores/advertencias)
pnpm run typecheck         # tsc --noEmit (TypeScript ^6.0.3)
pnpm test                  # Vitest (118 archivos, 640 tests)
pnpm run test:e2e          # Playwright E2E completo (18 specs)
pnpm run test:e2e:journeys # Playwright User Journeys (e2e/journeys)
pnpm run test:e2e:views    # Playwright Vistas y Componentes (e2e/views)
pnpm run test:visual       # Playwright auditoría visual (e2e/visual-audit.spec.ts)
pnpm run db:migrate        # Supabase CLI migrations (0001..0012)
```

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
