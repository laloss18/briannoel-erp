# AGENTS.md — Instrucciones para agentes (OpenCode + Claude)

> **Fuente única de instrucciones.** `CLAUDE.md` importa este archivo (`@AGENTS.md`), por lo que ambos agentes leen exactamente el mismo contenido.

## Qué es este proyecto

ERP PWA **offline-first** para venta de campo en ruta en Venezuela (crédito + contado, multi-moneda con **USD como moneda referencial**). Uso interno de la empresa. Único producto: "Galletas Trigo de Oro 90g" (cantidad variable por pedido).

La app Next.js ya existe y funciona con **datos mock** (provider local, sin Supabase conectado). La documentación sigue siendo la fuente de verdad para reglas, esquema y UX.

## Documentos pilares (fuente de verdad en `docs/`)

| Documento | Contenido |
|-----------|-----------|
| [`docs/DECISIONES.md`](docs/DECISIONES.md) | **Registro de decisiones (ADR)** — decisiones transversales y mapeo de hallazgos. Consultar primero. |
| [`docs/PRD.md`](docs/PRD.md) | Alcance, roles, historias de usuario, KPIs, criterios de aceptación (manda en **reglas de negocio**) |
| [`docs/TRD.md`](docs/TRD.md) | Arquitectura, stack, endpoints API, sync offline, seguridad, despliegue |
| [`docs/Appflow.md`](docs/Appflow.md) | Fases del proyecto, user journeys, métricas por fase |
| [`docs/Backend_Schema.md`](docs/Backend_Schema.md) | Tablas (16), índices, RLS policies, jobs, mapeo US→endpoints (**manda en esquema y seguridad**) |
| [`docs/UX_Design_Brief.md`](docs/UX_Design_Brief.md) | Paleta, componentes, flujos de interacción, breakpoints, guía de diseño |

**Jerarquía de verdad:** `docs/Backend_Schema.md` > `docs/PRD.md` (negocio) > `docs/DECISIONES.md` (el "por qué" transversal).

## Convenciones unificadas

- **Framework:** Next.js 16.3 (App Router) + TypeScript
- **Backend:** Node.js 20.x LTS + Express 4.18
- **DB:** PostgreSQL vía Supabase (Auth, Storage, Realtime)
- **PWA:** **Serwist** (`@serwist/next`), no `next-pwa`
- **Roles (ENUM):** `promotor`, `supervisor`, `cobrador`, `admin`, `owner` — **siempre en español, snake_case**
- **Campos DB:** snake_case (`metodo_pago`, no `metodoPago`)
- **Estados de pedido:** `captado`, `evaluado`, `rechazado`, `entregado`, `cancelado`, `pagado_parcial`, `pagado_total`, `devuelto`
- **Estados de deuda:** `pendiente`, `pagando`, `vencido`, `pagado`
- **Moneda:** **USD referencial** (`monto_total_usd`, `cobros.monto_usd`); VES se muestra con tasa de cambio (label sin sigla "BCV", aunque puede ser manual — ADR-27); descuento USD **manual**, aplica al pedido, no al cobro. **IVA** configurable y por pedido, **incluido en el precio unitario** (ADR-26); **recargo por mora 16% único a los 15 días vencido** sobre el total sin recargo (ADR-18); **precio unitario** por tipo de venta (`credito`/`contado`) editable por pedido. **Contado:** 3 días para pagar; impago convierte a crédito a 15 días desde la entrega (ADR-30). **BPP:** índice de recaudación por cohorte (cobrado al corte ÷ facturado × 100), no promedio por pedido; ticket promedio y tasa de cobro a tiempo separados; modos sin recargos (default) / con recargos; atribución cobrador/supervisor, no promotor (ADR-31, ADR-32).
- **Sync:** offline-first con IndexedDB; **LWW con `version` primario** (no confiar en `updated_at`); conflicto → `409` con registro ganador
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

Ver `docs/UX_Design_Brief.md` para el detalle.

## Skills instaladas

En `.agents/skills/`:

| Skill | Cuándo usarla |
|-------|---------------|
| `writing-plans` | **Planificación previa obligatoria**: Estructurar plan paso a paso antes de tocar código |
| `executing-plans` | Ejecutar planes de implementación tarea por tarea con verificación |
| `design-everyday-things` | Affordances, signifiers, modelos mentales intuitivos y prevención de errores |
| `ux-heuristics` | Auditar usabilidad con heurísticas de Nielsen y leyes de Krug |
| `emil-design-eng` | Microinteracciones fluidas, animaciones y sensación táctil pulida |
| `microinteractions` | Feedback inmediato, estados de carga, transiciones y microdetalles |
| `refactoring-ui` | Mejorar jerarquía visual, espaciado, paleta y profundidad limpia |
| `impeccable` | Auditoría y pulido integral de UI/UX y accesibilidad |
| `frontend-design` | Dirección visual, tipografía y decisiones estéticas intencionales |
| `ui-styling` | Componentes accesibles (patrones shadcn/ui + Tailwind) |
| `ui-ux-pro-max` | Guías de estilos, paletas, gráficos y reglas avanzadas UX |
| `web-typography` | Escala tipográfica, legibilidad y carga de fuentes móviles |
| `web-design-guidelines` | Cumplimiento de accesibilidad y Web Interface Guidelines |
| `vercel-react-best-practices` | Optimización de rendimiento React / Next.js (waterfalls, bundle, renders) |
| `vercel-composition-patterns` | Patrones de composición escalables en React 19 y diseño de componentes |
| `tailwind-4-docs` | Sintaxis, temas y mejores prácticas de Tailwind CSS v4 |
| `next-best-practices` | Convenciones App Router, Server Components y arquitectura Next.js |
| `next-dev-loop` | Durante desarrollo Next.js (hot reload, runtime debugging) |
| `pwa-development` | Service Workers (Serwist), manifest, cache y capacidades offline |
| `supabase` | Queries, RLS, Auth, Storage, Realtime |
| `supabase-postgres-best-practices` | Optimización de índices, RLS y consultas PostgreSQL en Supabase |
| `nodejs-backend-patterns` | Arquitectura de API Express y patrones de backend |
| `nodejs-best-practices` | Principios y seguridad en Node.js |
| `playwright-testing` | Tests E2E de flujos críticos de usuario |
| `webapp-testing` | Toolkit de testing local e interacción Playwright |
| `design-system` | Tokens de diseño, escalas y especificación de componentes |
| `find-skills` | Descubrir e instalar nuevas skills del ecosistema abierto |

### Especialistas de The Agency (`msitarzewski/agency-agents`)

Instalados en `.agents/skills/` y `~/.gemini/config/skills/`:

| Agente (`/<slug>`) | División | Cuándo usarlo en Briannoel ERP |
|--------------------|----------|--------------------------------|
| `agency-product-manager` | Product | Estrategia de producto, PRDs, priorización RICE y Roadmap Now/Next/Later |
| `agency-sprint-prioritizer` | Product | Planificación de sprints, alcance y asignación de capacidad |
| `agency-behavioral-nudge-engine` | Product | Psicología conductual, nudges de cobranza puntual y tabuladores de incentivos |
| `agency-workflow-architect` | Specialized | Mapeo exhaustivo de User Journeys, estados, ramas de fallo y handoffs entre roles |
| `agency-ux-researcher` | Design | Investigación de usabilidad en campo y recorridos cognitivos por rol |
| `agency-ux-architect` | Design | Arquitectura UX técnica, sistemas CSS, layouts adaptativos e implementación |
| `agency-ui-designer` | Design | Diseño visual de componentes, jerarquía y consistencia del sistema de diseño |
| `agency-ui-finish-gate-reviewer` | Design | Auditoría de acabado visual antes de entregar (evita interfaces genéricas) |
| `agency-data-visualization-engineer` | Engineering | Diseño de gráficas de KPIs perceptualmente honestas, legibles y accesibles |
| `agency-software-architect` | Engineering | Diseño de dominio (DDD), modularidad y decisiones de arquitectura |
| `agency-backend-architect` | Engineering | Arquitectura de API REST `/v1` (Node.js/Express + Supabase) |
| `agency-database-optimizer` | Engineering | Esquema PostgreSQL (16 tablas), índices, migraciones y tuning en Supabase |
| `agency-realtime-collaboration-engineer` | Engineering | Motor de sincronización offline-first (`IndexedDB`), resolución de conflictos `LWW`/`409` y Realtime |
| `agency-code-reviewer` | Engineering | Revisión constructiva de código (correctitud, seguridad, mantenibilidad y rendimiento) |
| `agency-codebase-archaeologist` | Specialized | Detección de deriva entre documentación (`PRD`/`Schema`/`ADRs`) y código real |
| `agency-ai-generated-code-security-auditor` | Security | Auditoría de seguridad, políticas RLS en Supabase, secretos y control de acceso por rol |
| `agency-test-automation-engineer` | Testing | Automatización E2E resiliente con Playwright y eliminación de pruebas inestables |
| `agency-performance-benchmarker` | Testing | Benchmarking de tiempos de respuesta móvil/desktop y Core Web Vitals |
| `agency-reality-checker` | Testing | Certificación de calidad basada en evidencia antes de pasar a producción |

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
npm run dev          # Next.js dev server ✅
npm run build        # Build de producción ✅
npm run lint         # ESLint ✅
npm run typecheck    # TypeScript --noEmit ✅ (requiere `npm run build` previo: genera .next/types)
npm test             # Vitest (42 suites, 161 tests passing) ✅
npx playwright test  # Playwright E2E (Desktop + Móvil + Conciliación) ✅
npm run db:migrate   # ⏳ Supabase migrations — pendiente
```

## Estado actual

- [x] docs/PRD.md
- [x] docs/TRD.md
- [x] docs/Appflow.md
- [x] docs/Backend_Schema.md
- [x] docs/UX_Design_Brief.md
- [x] docs/DECISIONES.md (37 ADRs)
- [x] Skills instaladas (27 técnicas + 19 especialistas de The Agency curados)
- [x] Validación cruzada + corrección de documentos (contradicciones y huecos resueltos; ver `docs/DECISIONES.md`)
- [x] Inicializar proyecto Next.js 16.3 (`npm run build` / `lint` / `typecheck` / `test` pasan)
- [x] Interfaz de usuario completa con datos mock (clientes, pedidos, cobros, KPIs, stock)
- [x] Renovación visual y ergonómica UX/UI estilo Modern Fintech (T0-T12 completados y testeados)
- [x] Cierre de Caja y Conciliación Masiva en `/cobros` (ADR-37, panel de arqueo y lote)
- [ ] Configurar Supabase (proyecto + 16 tablas + RLS + pg_cron)
- [ ] PWA offline real (Serwist + cola de mutaciones IndexedDB)

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
