# AGENTS.md — Instrucciones Maestras para Agentes IA (OpenCode, Claude, Cursor, Antigravity)

> **Fuente única y soberana de verdad.** Este archivo contiene todas las reglas de negocio, arquitectura, estándares y convenciones del proyecto para cualquier agente de IA.

## Qué es este proyecto

ERP PWA **offline-first** para venta de campo en ruta en Venezuela (crédito + contado, multi-moneda con **USD como moneda referencial**). Uso interno de la empresa. Único producto: "Galletas Trigo de Oro 90g" (cantidad variable por pedido).

La app Next.js ya existe y funciona con **datos mock** (provider local, sin Supabase conectado). La documentación sigue siendo la fuente de verdad para reglas, esquema y UX.

## Documentos pilares (fuente de verdad en `docs/`)

| Documento | Contenido |
|-----------|-----------|
| [`docs/decisions/DECISIONES.md`](docs/decisions/DECISIONES.md) | **Registro de decisiones (ADR)** — decisiones transversales (ADR-01 a ADR-43) y mapeo de hallazgos. Consultar primero. |
| [`docs/product/PRD.md`](docs/product/PRD.md) | Alcance, roles, historias de usuario, KPIs, criterios de aceptación (manda en **reglas de negocio**) |
| [`docs/architecture/TRD.md`](docs/architecture/TRD.md) | Arquitectura, stack, endpoints API, sync offline, seguridad, despliegue |
| [`docs/architecture/Backend_Schema.md`](docs/architecture/Backend_Schema.md) | Tablas (21), índices, RLS policies, jobs, mapeo US→endpoints (**manda en esquema y seguridad**) |
| [`docs/product/UX_Design_Brief.md`](docs/product/UX_Design_Brief.md) | Paleta, componentes, flujos de interacción, breakpoints, guía de diseño |
| [`docs/product/User_Journeys.md`](docs/product/User_Journeys.md) | **Catálogo maestro de User Journeys, Casos Borde y Roadmap de Implementación** — 8 User Journeys, 24 Casos Borde y matriz de UI/permisos para pruebas |

**Jerarquía de verdad:** `docs/architecture/Backend_Schema.md` > `docs/product/PRD.md` (negocio) > `docs/decisions/DECISIONES.md` (el "por qué" transversal).

## Convenciones unificadas

- **Framework:** Next.js 16.4.3 (App Router) + React 19.3.1 + TypeScript 5.9.3
- **Backend:** Node.js 20.x LTS + Express 4.18 (arquitectura preparada para Supabase PostgreSQL)
- **DB:** PostgreSQL vía Supabase (Auth, Storage, Realtime)
- **PWA:** **Serwist** (`@serwist/next`), no `next-pwa`
- **Código Interno en Inglés:** Nombres de funciones, variables, hooks, componentes, interfaces y comentarios están estandarizados en **inglés** (`components/orders`, `components/customers`, `components/payments`, `components/kpis`, `lib/domain`, `lib/data`, `lib/utils`, `lib/hooks`).
- **UI y Rutas en Español:** Las rutas de la aplicación (`/pedidos`, `/cobros`, `/clientes`, `/kpis`, `/stock`, `/mas`) y todos los textos visibles al usuario final en la interfaz se mantienen siempre en **español** para el personal de campo en Venezuela.
- **Roles (ENUM):** `promotor`, `supervisor`, `cobrador`, `admin`, `owner` — **siempre en español, snake_case** per `docs/Backend_Schema.md`
- **Campos DB:** snake_case (`metodo_pago`, no `metodoPago`) per `docs/Backend_Schema.md`
- **Estados de pedido:** 5 estados racionales (ADR-38): `captado`, `evaluado`, `entregado`, `cerrado`, `cancelado` (la condición financiera se desacopla a `deuda_estado`)
- **Estados de deuda:** `pendiente`, `pagando`, `vencido`, `pagado`
- **Moneda:** **USD referencial** (`monto_total_usd`, `cobros.monto_usd`); VES se muestra con tasa de cambio (label sin sigla "BCV", aunque puede ser manual — ADR-27); descuento USD **manual**, aplica al pedido, no al cobro. **IVA** configurable y por pedido, **incluido en el precio unitario** (ADR-26); **recargo por mora 16% único a los 6 días vencido (+21 días desde la entrega, ADR-34)** sobre el total sin recargo (ADR-18); **precio unitario** por producto y tipo de venta (`credito`/`contado`) editable por pedido (ADR-36). **Cierre manual con umbral residual:** hasta $1.00 USD por defecto para condonar centavos irrelevantes (`saldo_condonado_usd`, `cerrado_por`, `cerrado_at`, `motivo_cierre` — ADR-38). **Billetera de cliente:** saldo a favor por sobrepago reutilizable (`saldo_a_favor_usd` — ADR-39). **Contado:** 3 días para pagar; impago convierte a crédito a 15 días desde la entrega (ADR-30). **BPP:** índice de recaudación por cohorte (cobrado al corte ÷ facturado × 100), no promedio por pedido; ticket promedio y tasa de cobro a tiempo separados; modos sin recargos (default) / con recargos; atribución cobrador/supervisor, no promotor (ADR-31, ADR-32).
- **Nuevos Módulos Integrados:** Hoja de Ruta / PDF Cartera Offline en `/cobros` (ADR-41), Flujo de Efectivo Multi-Caja (ADR-42), y Nóminas Híbridas con comisiones y adelantos (ADR-43).
- **Sync:** offline-first con IndexedDB (`briannoel-erp-v1`: `synced`, `pending`, `blobs`); **LWW con `version` primario** (no confiar en `updated_at`); conflicto → `409` con registro ganador (ADR-40)
- **Cobros:** edición solo por `owner`/`admin` (auditada + invalida verificación); los demás roles nunca editan ni borran
- **API:** prefijo `/v1`, respuestas paginadas, contrato de errores uniforme

## Reglas críticas

1. **Cobros editables y borrables solo por `owner`/`admin`** — la edición queda auditada (`editado_por`/`editado_en`), invalida la verificación (re-aplicable al editar) y el borrado es **soft-delete** (`deleted_at`) que recalcula la deuda; los demás roles corrigen con un nuevo movimiento. Ver ADR-24, ADR-27.
2. **Dinero es server-authority**: `pedidos.subtotal_usd`, `iva_usd`, `monto_total_usd`, `monto_pagado_usd` y `deuda_estado` se calculan en servidor — el cliente nunca los sobrescribe
3. **IDs se generan en cliente (UUID v4)** al crear registros offline
4. **Soft-delete** (`deleted_at`) — nunca borrar físicamente registros sincronizables
5. **Fotos opcionales** y almacenadas cifradas en reposo (Supabase Storage + RLS + URL firmada). **No usar cifrado en el cliente.**
6. **Promotor no ve montos ni historial de cobros ni KPIs** — sí ve el **estado de deuda** (sin montos) de sus pedidos
7. **Cobrador solo ve sus deudas vencidas asignadas al pedido** (`pedidos.cobrador_asignado_id`); el cliente **no** se asigna a un cobrador, la zona puede compartirse. Ver ADR-25.
8. **Dueño tiene acceso total sin limitaciones**
9. **Plazo de crédito:** 15 días por defecto, flexible por cliente/pedido
10. **Asistencia** se deriva de los pedidos registrados (no hay check-in manual)
11. **Backend con `service_role`** + autorización en middleware; RLS como red de seguridad
12. **Jobs** corren en **pg_cron** (vencidos, inactivación de clientes a 7 días, KPIs)
13. **Atribución explícita (ADR-32):** owner/admin eligen captador, supervisor de entrega y cobrador; `registrado_por` es solo el operador que digitó. La cobranza real se lee `cobrador_id` → `supervisor_id` → `registrado_por`.
14. **Planificación previa obligatoria (`writing-plans`):** Antes de implementar cambios o features multi-paso, estructurar un plan de implementación detallado (objetivo, restricciones, tareas atómicas, interfaces, pruebas TDD y comandos de verificación) antes de escribir código.

## Guía de diseño (UX/UI)

Estilo **minimalista, orientado al cliente y sumamente intuitivo** para **usuarios no expertos en móviles**:
- Una tarea principal por pantalla; mucho espacio en blanco; lenguaje llano (sin jerga técnica).
- Botones grandes y evidentes; acciones críticas con icono **+ texto**; sin gestos ocultos.
- Validaciones y errores en español sencillo; estados vacíos siempre ofrecen la acción siguiente.
- Targets táctiles ≥ 44×44px, contraste WCAG AA.

### Doctrina de Diseño "Fintech PWA Compacto" (Pantallas de Entrada y Formularios):
- **Prohibición de Formularios Verticales Monolíticos:** Nunca apilar más de 3 campos verticales tradicionales en pantallas de captura o edición.
- **Hero Display Primero:** El importe o métrica principal domina la vista con conmutador en cápsula (USD / VES) y selector de entidad en pastilla flotante.
- **Fila de Chips de Atributos (`AttributeChipRow`):** Fechas, categorías, zonas, bancos y estados se configuran mediante un carrusel horizontal de chips táctiles con icono (`[ 📅 Hoy ] [ 🏷 Categoría ]`) que abren selectores en Bottom Sheet / Drawer táctil.
- **Filas Horizontales Clave-Valor (`CompactFieldRow`):** Los campos de texto o metadatos se organizan en tarjetas horizontales con la etiqueta a la izquierda y el input a la derecha.
- **Teclado Táctil Integrado en la Zona del Pulgar:** Para pantallas y modales numéricos (cobros, gastos, cantidades de pedido, arqueos), utilizar el teclado numérico de 4 columnas en el tercio inferior con confirmación directa `[ ✓ ]`.
- **Targets Táctiles:** Mínimo 44×44px en pastillas, chips y teclas; respuesta háptica/visual `active:scale-95`.

Ver `docs/product/UX_Design_Brief.md` para el detalle.

## Skills instaladas

En `.agents/skills/`:

| Skill | Cuándo usarla |
|-------|---------------|
| `writing-plans` | **Planificación previa obligatoria**: Estructurar plan paso a paso antes de tocar código |
| `executing-plans` | Ejecutar planes de implementación tarea por tarea con verificación |
| `shadcn` | Framework de componentes shadcn/ui: patrones de botones, formularios, diálogos y composición limpia |
| `form-design` | **Diseño ergonómico de formularios**: Orden de campos, layouts de columna única, etiquetas persistentes y feedback de error inmediato |
| `mobile-principles` | **Principios UX móvil en ruta**: Targets táctiles ≥44×44px, zonas de pulgar, doctina no-hover, áreas seguras y layouts simplificados |
| `ui-styling` | Componentes accesibles (patrones shadcn/ui + Tailwind v4) |
| `ui-ux-pro-max` | Guías de estilos, paletas, gráficos y reglas avanzadas UX |
| `impeccable` | Auditoría y pulido integral de UI/UX, jerarquía visual y accesibilidad |
| `emil-design-eng` | Microinteracciones fluidas, animaciones y sensación táctil pulida |
| `microinteractions` | Feedback inmediato, estados de carga, transiciones y microdetalles |
| `ux-heuristics` | Auditar usabilidad con heurísticas de Nielsen y leyes de Krug |
| `tailwind-4-docs` | Sintaxis, temas y mejores prácticas de Tailwind CSS v4 |
| `vercel-react-best-practices` | Optimización de rendimiento React / Next.js (waterfalls, bundle, renders) |
| `vercel-composition-patterns` | Patrones de composición escalables en React 19 y diseño de componentes |
| `next-best-practices` | Convenciones App Router, Server Components y arquitectura Next.js |
| `next-dev-loop` | Durante desarrollo Next.js (hot reload, runtime debugging) |
| `pwa-development` | Service Workers (Serwist), manifest, cache y capacidades offline |
| `supabase` | Queries, RLS, Auth, Storage, Realtime |
| `supabase-postgres-best-practices` | Optimización de índices, RLS y consultas PostgreSQL en Supabase |
| `nodejs-backend-patterns` | Arquitectura de API Express y patrones de backend |
| `github-actions` | **CI/CD Automatizado**: Creación y optimización de pipelines de GitHub Actions |
| `playwright-testing` | Tests E2E de flujos críticos de usuario |
| `playwright-cli` | Automatización de navegador e interacción CLI de Playwright (Microsoft) |
| `find-skills` | Descubrir e instalar nuevas skills del ecosistema abierto |

### Especialistas de The Agency (`msitarzewski/agency-agents`)

Instalados localmente en `.agents/skills/` (curados para este proyecto):

| Agente (`/<slug>`) | División | Cuándo usarlo en Briannoel ERP |
|--------------------|----------|--------------------------------|
| `agency-data-visualization-engineer` | Engineering | Diseño de gráficas de KPIs perceptualmente honestas, legibles y accesibles |
| `agency-software-architect` | Engineering | Diseño de dominio (DDD), modularidad y decisiones de arquitectura |
| `agency-backend-architect` | Engineering | Arquitectura de API REST `/v1` (Node.js/Express + Supabase) |
| `agency-database-optimizer` | Engineering | Esquema PostgreSQL (21 tablas), índices, migraciones y tuning en Supabase |
| `agency-realtime-collaboration-engineer` | Engineering | Motor de sincronización offline-first (`IndexedDB`), resolución de conflictos `LWW`/`409` y Realtime |
| `agency-code-reviewer` | Engineering | Revisión constructiva de código (correctitud, seguridad, mantenibilidad y rendimiento) |
| `agency-codebase-archaeologist` | Specialized | Detección de deriva entre documentación (`PRD`/`Schema`/`ADRs`) y código real |
| `agency-ai-generated-code-security-auditor` | Security | Auditoría de seguridad, políticas RLS en Supabase, secretos y control de acceso por rol |
| `agency-performance-benchmarker` | Testing | Benchmarking de tiempos de respuesta móvil/desktop y Core Web Vitals |

## Orden de verificación antes de considerar algo "listo"

```
1. Documentos actualizados (PRD/TRD/Schema/Decisions coherentes)
2. Código typechecks: npm run typecheck
3. Lint pasa: npm run lint
4. Tests pasan: npm test
5. Build funciona: npm run build
```

## Comandos (package.json)

```bash
npm run dev          # Next.js dev server en red local (0.0.0.0:3000) ✅
npm run build        # Build de producción ✅
npm run start:lan    # Servidor de producción rápido en red Wi-Fi (0.0.0.0:3000) ✅
npm run lan          # Build + servidor de producción en red Wi-Fi ✅
npm run lint         # ESLint ✅
npm run typecheck    # TypeScript --noEmit ✅ (requiere `npm run build` previo: genera .next/types)
npm test             # Vitest (91 suites, 375 tests passing) ✅
npm run test:e2e     # Playwright E2E completo (59 tests: Vistas, Componentes, Journeys y Offline) ✅
npm run test:e2e:journeys # Playwright User Journeys (UJ-01 al UJ-06 + 18 Casos Borde) ✅
npm run test:e2e:views    # Playwright Vistas y Componentes (34 tests en 8 suites) ✅
npm run db:migrate   # Supabase CLI migrations (`supabase/migrations/0001_schema.sql`, `0002_rls.sql`, `0003_cron.sql`) ✅
```

## Estado actual

- [x] docs/product/PRD.md (actualizado a versión 2.1 con 5 estados, cierre residual, billetera, Flujo de Efectivo, Nóminas, PDF Cartera y Sección 13 de Estándares Visuales Apple-Fintech PWA)
- [x] docs/architecture/TRD.md (actualizado a Next.js 16.4.3, React 19.3.1, Serwist, IndexedDB y endpoints v1)
- [x] docs/architecture/Backend_Schema.md (26 tablas incluyendo tesorería/CxP, RLS completo, índices y mapeo de historias)
- [x] docs/product/UX_Design_Brief.md
- [x] docs/decisions/DECISIONES.md (43 ADRs — incorporados ADR-41, ADR-42 y ADR-43)
- [x] docs/product/User_Journeys.md (Catálogo maestro de 8 User Journeys + 24 Casos Borde + Roadmap)
- [x] Skills instaladas (27 técnicas + 19 especialistas de The Agency curados)
- [x] Validación cruzada + corrección de documentos (contradicciones y huecos resueltos; ver `docs/DECISIONES.md`)
- [x] Inicializar proyecto Next.js 16.4 (`npm run build` / `lint` / `typecheck` / `test` pasan)
- [x] Interfaz de usuario completa con datos mock (clientes, pedidos, cobros, KPIs, stock)
- [x] Renovación visual y ergonómica UX/UI estilo Modern Fintech (T0-T12 completados y testeados)
- [x] Cierre de Caja y Conciliación Masiva en `/cobros` (ADR-37, panel de arqueo y lote)
- [x] 5 Estados de Pedidos, Cierre Manual con Umbral Residual (ADR-38) y Billetera de Cliente (ADR-39)
- [x] Filtrado flexible por períodos en Conciliación de Cobros (`/cobros`)
- [x] Optimización de rendimiento, acceso Wi-Fi/LAN (`0.0.0.0`), actualización de stack (`Next.js 16.4.3`, `React 19.3.1`), 0 vulnerabilidades `npm audit` y cabeceras de seguridad HTTP/CSP
- [x] PWA offline real (Serwist + cola de mutaciones IndexedDB completa para las 20 colecciones)
- [x] Refactorización integral de arquitectura a inglés y modularización v2 (`lib/domain/kpis/*`, `lib/data/mock/*`, `lib/hooks/*`, lazy-loading de modales con `next/dynamic`, 91 suites / 375 unit tests en `tests/unit/`, 59 Playwright E2E pasando, 0 advertencias ESLint, CI/CD en `.github/workflows/ci.yml`)
- [x] Fase 2: Implementación de Hoja de Ruta / PDF Cartera de Cobro Offline (ADR-41, UJ-03)
- [x] Fase 2: Implementación de Módulo de Flujo de Efectivo Multi-Caja (ADR-42, UJ-07) y optimización ergonómica responsive móvil (Drawer hamburguesa + FAB contextual + edición auditada de cuentas)
- [x] Fase 2: Implementación de Módulo de Nóminas Híbridas (ADR-43, UJ-08)
- [x] DESIGN.md (Documento Soberano: Sistema de diseño Apple-Fintech, tokens, componentes atómicos y doctrina no-monolítica)
- [x] Refactorización integral UI/UX Apple-Fintech y Atomización: suite de primitivas atómicas en `components/ui/` (`<Pill>`, `<HeroAmountDisplay>`, `<Stepper>`, `<CapsuleToggle>`, `<CompactFieldRow>`, `<AttributeChipRow>`), cero botones/inputs sueltos en tarjetas y modales, cero formularios monolíticos en Cobros, Pedidos y Clientes. 91 suites / 375 tests unitarios pasando al 100%.
- [x] Configurar Supabase CLI + migraciones SQL declarativas (`supabase/migrations/0001_schema.sql`, `0002_rls.sql`, `0003_cron.sql`, `supabase/seed.sql`, `.env.example`)

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
