# Briannoel ERP — Venta de Campo en Ruta

ERP PWA **offline-first** diseñado para la operación de venta de campo en ruta en Venezuela: ventas a crédito y de contado, soporte multi-moneda con **USD como moneda referencial** y tasa cambiaria VES configurable. Uso interno de la empresa para la comercialización del producto único **"Galletas Trigo de Oro 90g"** (cantidad variable por pedido).

---

## Estado Actual del Proyecto

El proyecto se encuentra en **fase funcional frontend completa** con proveedor de datos local (`MockDataProvider` con persistencia en `localStorage` y caché reactiva en memoria `dataCache` de `0ms`), listo para su conexión con **Supabase** (`PostgreSQL` + `RLS` + `Storage` + `pg_cron`).

- **17 rutas interactivas** adaptadas para campo móvil (`375px`) y operación de escritorio (`1280px` con layouts de 2 columnas `lg:grid-cols-12`).
- **Sistema de Diseño de 3 capas** en Tailwind CSS v4 (`Primitive → Semantic → Component`) con soporte completo para modo claro/oscuro y contraste accesible WCAG AA.
- **5 roles operativos** (`promotor`, `supervisor`, `cobrador`, `admin`, `owner`) con permisos granulares y conmutador de sesión en vivo para pruebas.
- **Suite de pruebas** unitarias con Vitest (42 suites, 161 tests pasando) y pruebas E2E de navegación y conciliación con Playwright.

---

## Arquitectura y Estructura de Carpetas

```text
briannoel-erp/
├── app/                        # Next.js 16.3 App Router
│   ├── (app)/                  # Rutas autenticadas con AppShell (Header + Sidebar + BottomNav)
│   │   ├── page.tsx            # Inicio: bandeja priorizada por rol y resumen diario
│   │   ├── clientes/           # Directorio, creación, edición y ficha de cliente (2 columnas)
│   │   ├── pedidos/            # Listado, captura asistida con calculadora en vivo y detalle
│   │   ├── cobros/             # Historial de cobros, conciliación y formulario de registro
│   │   ├── kpis/               # Tablero analítico (Cohortes BPP, Aging Debt, Zonas, Alertas)
│   │   ├── stock/              # Inventario por persona y transferencias de cajas
│   │   └── mas/                # Menú secundario, Gestión de Zonas, Ajustes, Perfil y Ayuda
│   ├── login/                  # Inicio de sesión y selector rápido de roles demo
│   └── globals.css             # Tokens CSS de 3 capas (@theme inline Tailwind v4)
├── components/
│   ├── app/                    # Shell de aplicación (Header, BottomNav, Sidebar, RoleGuard)
│   ├── ui/                     # Primitivas de UI (Button, Card, Segmented, Modal, Skeleton, Chart)
│   ├── clientes/               # Formulario y tarjetas de clientes
│   ├── pedidos/                # Calculadora PedidoTotalesLive, timeline, cobros y modales
│   ├── cobros/                 # Formulario de cobros multi-moneda y filtros
│   └── kpis/                   # Subcomponentes modulares de analítica y gráficas
├── lib/
│   ├── data/                   # Capa de acceso a datos (DataProvider, MockDataProvider, DataCache 0ms)
│   ├── domain/                 # Barril de lógica de negocio pura (clientes, pedidos, cobros, kpis, stock, permisos)
│   ├── utils/                  # Barril de utilidades transversales (format, cn, geo O(1), navigation, csv)
│   ├── hooks/                  # Hooks de React reutilizables (useDebounce, useLocalDraft)
│   └── session/                # Contexto de sesión activa y cambio de rol en caliente
├── types/                      # Contratos TypeScript alineados 1:1 con las 16 tablas de PostgreSQL
├── data/                       # Semillas deterministas (estados, municipios, zonas y datos demo)
├── e2e/                        # Pruebas End-to-End con Playwright (móvil y desktop)
└── docs/                       # Documentación maestra del proyecto (Fuente de Verdad)
    └── archive/plans/          # Historial archivado de planes de implementación previos
```

---

## Reglas Críticas de Negocio (ADRs)

1. **Moneda referencial USD (ADR-27):** Todos los saldos (`subtotal_usd`, `iva_usd`, `monto_total_usd`, `monto_pagado_usd`) se calculan en USD. Los pagos en bolívares (`VES`) registran la tasa de cambio vigente sin usar la sigla "BCV" en etiquetas de interfaz.
2. **IVA incluido en precio unitario (ADR-26):** El precio por unidad (`credito` o `contado`) ya incluye el IVA; el sistema desglosa la base imponible y el impuesto automáticamente.
3. **Ventana de contado y conversión a crédito (ADR-30):** Los pedidos de contado disponen de 3 días desde la entrega para pagarse al precio de contado; si vencen impagos, se convierten automáticamente a crédito (15 días desde la entrega al precio de crédito).
4. **Recargo único por mora del 16% (ADR-18):** A los 15 días después del vencimiento con saldo pendiente, se aplica un recargo único del `16%` sobre el total base sin recargo.
5. **BPP e Índice de Recaudación por Cohorte (ADR-31, ADR-32):** Evalúa la cobranza real sobre los pedidos entregados en un rango de fechas hasta su fecha de corte, atribuida al `cobrador` o `supervisor` responsable (nunca al promotor).
6. **Edición y borrado de cobros restringido (ADR-24):** Solo `owner` y `admin` pueden editar (auditado con `editado_por`/`editado_en`, invalidando la verificación previa) o eliminar (`soft-delete`) un cobro.

---

## Matriz de Roles y Permisos

| Capacidad | `promotor` | `supervisor` | `cobrador` | `admin` / `owner` |
|-----------|:----------:|:------------:|:----------:|:-----------------:|
| Captar pedidos y crear clientes | Sí | Sí | No | Sí |
| Ver montos en USD/VES e historial de cobros | **No** (solo estado de deuda) | Sí | Sí (solo asignados) | Sí (acceso total) |
| Evaluar, entregar o rechazar pedidos | No | Sí | No | Sí |
| Registrar cobros en ruta | No | Sí | Sí | Sí |
| Verificar / conciliar cobros | No | Sí | No | Sí |
| Editar o eliminar cobros registrados | No | No | No | **Sí (auditado)** |
| Ver tablero de KPIs | Mi desempeño (unidades) | Mi cartera + BPP | Mi cartera + BPP | Negocio completo |
| Gestionar inventario (`Stock`) y `Ajustes` | No | Lectura / Entregas | No | Control total |

---

## Sistema de Diseño (3 Capas + Ergonomía Móvil)

Definido en [`app/globals.css`](app/globals.css) bajo Tailwind CSS v4:

- **Capa 1 — Primitivas:** Escala cromática calibrada para lectura bajo luz solar intensa (`slate`, `blue`, `emerald`, `amber`, `rose`).
- **Capa 2 — Semántica:** Tokens adaptativos `--color-background`, `--color-surface`, `--color-foreground`, `--color-primary`, `--color-success`, `--color-warning`, `--color-danger` y tokens de antigüedad de deuda (`--color-aging-warn`, `--color-aging-critical`).
- **Capa 3 — Componentes:** Targets táctiles mínimos de `44×44px` (`h-11`), barras de acción inferiores fijas (`sticky`) en formularios móviles, formularios seccionados en contenedores `<Card>` de alto contraste y layouts de 2 columnas (`lg:grid-cols-12`) en pantallas grandes.

---

## Documentación Maestra (`docs/`)

La jerarquía de verdad del proyecto es: **`docs/Backend_Schema.md` > `docs/PRD.md` > `docs/DECISIONES.md`**.

| Documento | Propósito |
|-----------|-----------|
| [`docs/DECISIONES.md`](docs/DECISIONES.md) | **Registro de decisiones (ADRs 01–36)** — decisiones transversales de negocio y arquitectura. |
| [`docs/PRD.md`](docs/PRD.md) | Historias de usuario, reglas de negocio, KPIs y criterios de aceptación. |
| [`docs/TRD.md`](docs/TRD.md) | Arquitectura técnica, endpoints API `/v1`, sincronización offline LWW y seguridad. |
| [`docs/Backend_Schema.md`](docs/Backend_Schema.md) | Esquema PostgreSQL (16 tablas), índices, políticas RLS y tareas programadas en `pg_cron`. |
| [`docs/Appflow.md`](docs/Appflow.md) | Flujos de usuario por rol y métricas operativas. |
| [`docs/UX_Design_Brief.md`](docs/UX_Design_Brief.md) | Guía de diseño visual, paleta, tipografía y heurísticas de usabilidad en ruta. |
| [`AGENTS.md`](AGENTS.md) | Instrucciones operativas y reglas críticas para agentes de IA. |

---

## Requisitos y Comandos de Desarrollo

- **Node.js:** `20.x LTS`

```bash
# Instalar dependencias
npm install

# Iniciar servidor de desarrollo (http://localhost:3000)
npm run dev

# Compilar build de producción
npm run build

# Verificación estática de tipos TypeScript (ejecutar tras npm run build)
npm run typecheck

# Linter de código (ESLint)
npm run lint

# Ejecutar suite de pruebas unitarias (Vitest)
npm test

# Ejecutar pruebas E2E en navegador (Playwright)
npx playwright test
```
