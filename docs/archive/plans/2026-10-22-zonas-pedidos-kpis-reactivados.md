# Plan de Implementación: Gestión y Filtro Escalable de Zonas, Layout de Pedidos, Menú Contextual Desktop, Salud de Cartera, Clientes Reactivados y Tooltip de Ventas

**Fecha:** 22 de Octubre de 2026  
**Rama / Entorno:** ERP PWA Briannoel (Offline-first, Next.js 16.3 + TypeScript)  
**Solicitante:** Dueño / Administrador del Proyecto  

---

## 1. Resumen Ejecutivo de Objetivos

El presente plan aborda 7 requerimientos clave solicitados para elevar la usabilidad, consistencia visual y precisión de las reglas de negocio del sistema:

1. **Filtro de Zonas Alfabético y Escalable (>300 Zonas):**  
   Ordenar las zonas alfabéticamente (A-Z) y reemplazar la masa de botones estáticos por un selector interactivo y buscable (`FiltroZonasSearchable`) con buscador en tiempo real, selección masiva ("Todas" / "Ninguna"), contador de selección y scroll optimizado, reutilizable en Clientes y Pedidos.
2. **Apartado para Gestión de Zonas (CRUD y Corrección de Errores):**  
   Implementar una interfaz de administración de zonas en `/mas/zonas` (con acceso directo desde Clientes para `owner`, `admin` y `supervisor`), permitiendo corregir nombres mal escritos, reasignar municipios/estados, crear zonas nuevas y eliminar zonas sin uso.
3. **Optimización del Layout de Pedidos (2 Columnas Desktop / 1 Columna Móvil):**  
   Retornar al layout ergonómico de 2 columnas en desktop (`grid grid-cols-1 md:grid-cols-2 gap-3.5`) y 1 columna en móvil, eliminando el estiramiento horizontal artificial de las tarjetas y permitiendo ver más pedidos por pantalla de forma compacta y visualmente jerarquizada.
4. **Menú Contextual en Desktop (Sin Modal ni Desenfoque de Pantalla):**  
   Resolver el problema donde el menú de opciones abría un modal con fondo desenfocado (`backdrop-blur`) en desktop. Dado que `Modal` usa un portal a `document.body`, se corrige para que en desktop se renderice exclusivamente un menú desplegable (popover) anclado al botón y sin overlay ni backdrop.
5. **Optimización de la Tarjeta "Salud de la Cartera" en KPIs:**  
   Rediseñar el bloque de riesgo y salud de cartera en `CohortSummaryBlocks` para evitar comprimir 5 columnas diminutas dentro de un contenedor de 1/3 de pantalla. Organizar las métricas en dos grupos claros (Al día / En riesgo) con tipografía proporcionada y sin texto solapado.
6. **Definición y Corrección de "Clientes Reactivados" vs "Clientes Activos":**  
   Corregir el cálculo en `lib/kpis.ts`: un cliente reactivado es un cliente antiguo cuyo primer pedido en el período ocurrió tras **más de 15 días de inactividad** desde su pedido anterior. Garantizar que `reactivados` sea un subconjunto de los clientes activos del período (`reactivados <= clientesActivos`), resolviendo la incongruencia observada (33 reactivados vs 30 activos).
7. **Tooltip Interactivo en el Gráfico de Evolución de Ventas:**  
   Dotar al componente `LineChart` en `components/ui/chart.tsx` de un tooltip flotante al pasar el cursor o interactuar por toque/foco, mostrando la fecha y el monto exacto en USD para cada serie con guía vertical.

---

## 2. Decisiones de Diseño y Arquitectura

```mermaid
graph TD
    A[Requerimientos del Usuario] --> B[Zonas Escalables & CRUD]
    A --> C[Pedidos Layout & CardMenu]
    A --> D[KPIs: Reactivados, Salud de Cartera & Tooltip]

    B --> B1[FiltroZonasSearchable: A-Z + Búsqueda en vivo]
    B --> B2[CRUD Zonas en provider & /mas/zonas]

    C --> C1[Pedidos: 2 cols Desktop / 1 col Móvil]
    C --> C2[CardMenu: Popover puro en Desktop, ActionSheet solo en Móvil]

    D --> D1[lib/kpis.ts: Regla >15d inactividad para Reactivados]
    D --> D2[CohortSummaryBlocks: Layout armónico Al día vs En riesgo]
    D --> D3[LineChart: Tooltip interactivo con hover/focus y guía]
```

---

## 3. Cambios Propuestos por Componente

### Componente 1: Corrección de Clientes Reactivados (`lib/kpis.ts` y tests)

#### [MODIFY] `lib/kpis.ts`
- **Problema:** `calcularNuevosReactivados` contaba como "reactivado" a todo cliente cuyo primer pedido fue anterior a `inicio` y que tuviese algún pedido en el período, incluyendo a clientes habituales que compran todas las semanas. Esto generaba que `reactivados` (33) superara a `clientesActivos` (30).
- **Regla acordada:**
  1. Un cliente es **activo en el período** si tiene al menos un pedido entregado/no cancelado en `[inicio, fin]`.
  2. Es **nuevo** si su primer pedido histórico de la vida cayó dentro de `[inicio, fin]`.
  3. Es **reactivado** si ya tenía pedidos previos (`primerPedidoHistorico < inicio`) y entre su **primer pedido dentro del período** y su **último pedido inmediatamente anterior**, transcurrieron **más de 15 días** (período de inactividad del crédito/compra).
  4. Los demás clientes activos son **habituales** (su intervalo fue `<= 15 días`).
  5. Matemáticamente: `clientesActivos = nuevos + reactivados + habituales`, por lo que `reactivados` nunca puede exceder `clientesActivos`.

#### [MODIFY] `lib/kpis.test.ts`
- Pruebas unitarias de las 4 condiciones (nuevo, reactivado tras >15d, habitual recurrente, límite <= clientesActivos).

---

### Componente 2: Optimización de "Salud de la Cartera" (`components/kpis/cohort-summary-blocks.tsx`)

#### [MODIFY] `components/kpis/cohort-summary-blocks.tsx`
- Reestructurar el bloque en 2 subsecciones visualmente armoniosas:
  1. **Al día:** `Pagados 100%` y `Abonando en curso`.
  2. **En riesgo:** `Sin abonos`, `Vencidos (1-15d)` y `Morosos (+15d)` en un sub-grid proporcionado y legible.

---

### Componente 3: Menú Contextual en Desktop (`components/ui/action-menu.tsx`)

#### [MODIFY] `components/ui/action-menu.tsx`
- Evitar el montaje del portal de `ActionSheet` en desktop para que no aplique backdrop ni blur.
- Mantener popover flotante anclado en desktop con listener de Escape y click-outside.

---

### Componente 4: Filtro de Zonas Escalable (>300 Zonas)

#### [NEW] `components/ui/zone-multi-select.tsx`
- Selector alfabético ordenado A-Z, con buscador en tiempo real, selección masiva ("Todas" / "Ninguna"), contador y agrupador de letras o scroll optimizado.

#### [MODIFY] `app/(app)/clientes/page.tsx` y `app/(app)/pedidos/page.tsx`
- Integrar `ZoneMultiSelect` en los filtros de ambas páginas.

---

### Componente 5: Gestión de Zonas (CRUD / Corrección de Errores)

#### [MODIFY] `lib/data/provider.ts` y `lib/data/mock-provider.ts`
- Agregar `updateZona(id, patch)` y `deleteZona(id)`.

#### [NEW] `app/(app)/mas/zonas/page.tsx`
- Interfaz completa para listar, buscar, crear, corregir errores ortográficos y eliminar zonas.

#### [MODIFY] `app/(app)/mas/page.tsx`
- Enlace directo a "Gestión de Zonas".

---

### Componente 6: Layout de Pedidos (2 Columnas en Desktop / 1 en Móvil)

#### [MODIFY] `app/(app)/pedidos/page.tsx` y `components/pedidos/pedido-card.tsx`
- Grilla responsiva de 2 columnas en desktop (`grid grid-cols-1 md:grid-cols-2 gap-3.5`) y 1 en móvil.
- Refinamiento de proporciones de la tarjeta.

---

### Componente 7: Tooltip en Gráfico de Evolución de Ventas (`components/ui/chart.tsx`)

#### [MODIFY] `components/ui/chart.tsx`
- En `LineChart`, incorporar hover/focus interactivo con línea guía y tooltip flotante con fecha y valor USD.

---

## 4. Plan de Verificación

```bash
npm test
npm run typecheck
npm run lint
npm run build
```
