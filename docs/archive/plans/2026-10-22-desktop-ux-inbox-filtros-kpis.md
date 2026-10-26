# Plan de Implementación: Optimización UX Desktop, Inbox de Jornada, Filtros Avanzados y Perfeccionamiento de KPIs

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Perfeccionar la experiencia de usuario desktop y móvil del ERP Briannoel implementando una barra lateral permanentemente fija al viewport con scroll independiente, una bandeja de entrada (inbox) de la jornada en el Inicio, filtros por estado geográfico con selección múltiple de zonas en Clientes y Pedidos (layout de una sola columna y multi-selección de promotores/supervisores), clarificación de clientes activos vs reactivados en KPIs, visibilidad de pedidos pagados y en curso en salud de cartera de cohorte, cifras en bolívares bancarios reales en el desglose de canales, y controles de filtrado por estado, selección de zonas, ordenamiento y límites en cartera vencida.

**Architecture:**
1. **Desktop Shell & Fixed Sidebar:** Migración del `SideNav` a `fixed top-0 left-0 bottom-0 h-dvh w-64 z-30` con compensación `md:pl-64` en el contenedor principal de `AppShell`. Esto garantiza que la navegación permanezca visible al 100% durante el scroll de página en cualquier navegador o resolución.
2. **Inbox de la Jornada (Home / Inicio):** Sección interactiva en `app/(app)/page.tsx` que reúne la actividad del día actual (pedidos creados/entregados, cobros registrados y visitas), con pestañas de filtrado ("Todos", "Pedidos", "Cobros") y enlaces directos de gestión.
3. **Filtros Geográficos y Multi-Selección:**
   - **Clientes:** Filtro por estado geográfico (Carabobo / Aragua / Todos) que acota dinámicamente las zonas; selección múltiple de zonas con badges/checkboxes interactivos; selector de ordenamiento (A-Z, Z-A, recientes, score, límite de crédito).
   - **Pedidos:** Reestructuración a layout de una sola columna (`flex flex-col gap-3 max-w-4xl`), tarjeta responsiva ampliada (`PedidoCard`), filtro por estado geográfico y zonas multi-select, más multi-select para promotores y supervisores.
4. **Perfeccionamiento de Métricas y KPIs:**
   - **Resumen Ejecutivo:** Clarificación nítida entre "Clientes Activos" (compraron en el período) y "Clientes Reactivados" (recompraron tras >30 días sin pedidos).
   - **Salud de la Cartera (Cohorte):** Desglose explícito de pedidos: Pagados en su totalidad (`bpp.pagados`), En proceso / Abonando (`bpp.enCurso`), Vencidos (`bpp.vencidos`), Morosos (`bpp.morosos`) y Sin abonos al corte (`bpp.sinAbonoAlCorte`).
   - **Desglose de Canales Bancarios:** En canales en VES (Pago Móvil, Transferencia bancaria, Efectivo Bs), presentar el total en Bolívares como cifra principal en negrita para cotejo bancario directo, con referencia en USD secundaria.
   - **Cartera Vencida por Zona:** Incorporar controles de filtrado por estado geográfico, multi-selección de zonas específicas, selector de límite (Top 5, Top 10, Top 20, Todas) para prevenir scrolls infinitos con 1000 zonas, y ordenamiento (Mayor deuda, Menor deuda, Alfabético).

**Tech Stack:** Next.js 16.3 (App Router), TypeScript 5.x, Tailwind CSS v4, Lucide Icons, Vitest.

---

## Global Constraints

- **Moneda y Conciliación:** En canales en Bolívares (Pago Móvil, Transferencia bancaria, Efectivo Bs.), el monto en Bs. depositado en el banco es la cifra contable primaria; la conversión a USD referencial se mantiene para consolidados.
- **Roles y Privilegios:** Promotores nunca ven montos de cobranza ni KPIs financieros. Cobradores y supervisores ven su alcance asignado. Dueño y administrador tienen acceso irrestricto.
- **Ergonomía Mobile & Desktop:** Target táctil mínimo de 44x44px, tipografía WCAG AA, interfaces fluidas sin scroll horizontal ciego.
- **Suites de Pruebas:** Los 16 archivos de tests unitarios (46 tests actuales) deben mantenerse en verde y añadir cobertura para cada nuevo componente.

---

## Review Focus

1. **Persistencia de la Barra Lateral Desktop:** Verificar que al deslizar páginas largas (como pedidos o KPIs), la barra lateral no se desplace ni se recorte en ningún navegador.
2. **Rendimiento de Multi-Selección con Datos Masivos:** Los filtros de zonas múltiples por estado deben ser instantáneos (O(1) o O(Z)) sin re-renderizados costosos.
3. **Escalabilidad de Cartera Vencida:** Comprobar que al limitar a Top 5 o Top 10, la lista mantenga un tamaño compacto y ergonómico.
4. **Legibilidad de Cifras en Bolívares:** Asegurar que los números en Bs. muestren separadores de miles y decimales venezolanos (`Bs 1.250,50`) sin truncamientos.
5. **Responsividad del Inbox en Inicio:** Comprobar que el feed de actividad del día sea legible y táctil tanto en pantallas móviles como en monitores panorámicos.

---

## Proposed Changes

### Componente 1: Barra Lateral Fija al Viewport Desktop (`SideNav` y `AppShell`)

#### [MODIFY] `components/app/side-nav.tsx`
- Cambiar la clase del contenedor `<aside>`:
  ```tsx
  <aside className="fixed top-0 left-0 bottom-0 z-30 hidden h-dvh w-64 flex-col border-r border-border bg-surface md:flex">
  ```
- Mantener el encabezado de marca superior (`shrink-0 px-5 py-5`).
- Mantener la navegación con scroll independiente (`flex-1 overflow-y-auto px-3 py-2`).
- Mantener el bloque de perfil inferior anclado (`shrink-0 border-t border-border/60 p-3`).

#### [MODIFY] `components/app/app-shell.tsx`
- Agregar compensación de margen izquierdo `md:pl-64` al contenedor principal para que el contenido no quede oculto bajo la barra fija:
  ```tsx
  <div className="flex min-h-dvh overflow-x-hidden">
    <SideNav />
    <div className="flex min-h-dvh min-w-0 flex-1 flex-col md:pl-64">
      <AppHeader />
      <main className="mx-auto w-full max-w-7xl min-w-0 flex-1 px-4 pb-32 pt-5 sm:px-6 md:px-8 md:pb-12">
        {children}
      </main>
      <BottomNav />
    </div>
  </div>
  ```

---

### Componente 2: Inbox de la Jornada en Página de Inicio (`HomePage`)

#### [MODIFY] `app/(app)/page.tsx`
- Cargar los eventos de hoy desde el proveedor de datos:
  - Pedidos del día (`fecha_pedido.slice(0, 10) === HOY` o `fecha_entrega.slice(0, 10) === HOY`).
  - Cobros registrados hoy (`fecha_cobro.slice(0, 10) === HOY`).
  - Visitas programadas para hoy (`fecha_programada === HOY`).
- Renderizar componente **"Bandeja de la jornada" (Inbox de actividad diaria)**:
  - Selector de pestañas: `Todos`, `Pedidos`, `Cobros`.
  - Tarjetas de actividad con hora, cliente, estado, monto/unidades y enlace directo a la ficha del pedido o cobro.
  - Estado vacío motivador si la jornada apenas inicia ("Sin actividad registrada hoy todavía").

#### [MODIFY] `app/(app)/page.test.tsx`
- Actualizar y ampliar los tests de `HomePage` para verificar que la bandeja de la jornada renderice los eventos del día.

---

### Componente 3: Filtros por Estado, Zonas Multi-Select y Ordenamiento en Clientes (`ClientesPage`)

#### [MODIFY] `app/(app)/clientes/page.tsx`
- Cargar `estados` y `municipios` junto con `clientes`, `pedidos` y `zonas`.
- Extender la interfaz `FiltrosClientes`:
  ```typescript
  interface FiltrosClientes {
    estadoGeoId: string;
    zonasIds: string[];
    deuda: DeudaEstado | "";
    score: FiltroScore;
    nuevos: FiltroNuevos;
    desde: string;
    hasta: string;
    orden: "nombre_asc" | "nombre_desc" | "recientes" | "antiguos" | "score_desc" | "credito_desc";
  }
  ```
- Al seleccionar un estado geográfico (ej. Carabobo), acotar dinámicamente las zonas mostradas a las de ese estado.
- Permitir selección múltiple de zonas mediante badges interactivos con toggle de checkbox.
- Incorporar selector de ordenamiento de la lista:
  - Alfabético (A–Z) [Por defecto]
  - Alfabético (Z–A)
  - Más recientes
  - Más antiguos
  - Mayor score crediticio
  - Mayor límite de crédito

---

### Componente 4: Pedidos en Columna Única, Filtros por Estado y Multi-Selección (`PedidosPage` y `PedidoCard`)

#### [MODIFY] `app/(app)/pedidos/page.tsx`
- Cambiar el layout del listado de pedidos de `grid md:grid-cols-2` a una sola columna centrada y espaciosa:
  ```tsx
  <ul className="flex flex-col gap-3 max-w-4xl mx-auto">
  ```
- Extender la interfaz `FiltrosPedidos`:
  ```typescript
  interface FiltrosPedidos {
    estado: EstadoPedido | "todos";
    tipoVenta: TipoVenta | "";
    deuda: DeudaEstado | "";
    estadoGeoId: string;
    zonasIds: string[];
    promotoresIds: string[];
    supervisoresIds: string[];
    entregaDesde: string;
    entregaHasta: string;
    vencDesde: string;
    vencHasta: string;
    telefono: string;
    documento: string;
    sinCobrador: boolean;
  }
  ```
- En el modal de filtros:
  - Selector de estado geográfico (Carabobo / Aragua / Todos) con acotación dinámica de zonas asociadas.
  - Multi-select de zonas con pills clickeables.
  - Multi-select de promotores con pills/checkboxes.
  - Multi-select de supervisores con pills/checkboxes.

#### [MODIFY] `components/pedidos/pedido-card.tsx`
- Optimizar la presentación para el formato de columna única:
  - En pantallas medianas y grandes, organizar la información horizontalmente de forma limpia: cliente + ID a la izquierda, detalles de entrega/deuda y badges en el centro, montos destacados y botones de acción a la derecha.
  - En móviles, mantener el apilamiento ergonómico de 1 columna con botones de 44px de altura.

---

### Componente 5: Clarificación de Clientes Activos y Reactivados en KPIs

#### [MODIFY] `components/kpis/resumen-ejecutivo-card.tsx`
- Separar visualmente la métrica de **Clientes activos** (clientes con compras en el período) de **Clientes reactivados** (clientes que volvieron a comprar tras >30 días de inactividad) y **Clientes nuevos**.
- En la tarjeta de Clientes Activos para gerencia:
  - Valor: Total de clientes con pedidos en el período.
  - Subtexto: Desglose claro: `X nuevos · Y reactivados · Z habituales`.
  - Icono explicativo con tooltip informativo sin jerga confusa.

---

### Componente 6: Salud de la Cartera en Bloques de Cohorte (`CohortSummaryBlocks`)

#### [MODIFY] `components/kpis/cohort-summary-blocks.tsx`
- En el Bloque 2 ("Riesgo y Salud de Cartera"):
  - Incorporar la distribución completa de estados de deuda de los pedidos de la cohorte:
    - **Pagados (100%):** `{numero(bpp.pagados)}` pedidos (tono verde éxito).
    - **Abonando / En curso:** `{numero(bpp.enCurso)}` pedidos (tono azul/info).
    - **Vencidos (1–15d):** `{numero(bpp.vencidos)}` pedidos (tono amarillo advertencia).
    - **Morosos (+15d):** `{numero(bpp.morosos)}` pedidos (tono rojo peligro).
    - **Sin abonos al corte:** `{numero(bpp.sinAbonoAlCorte)}` pedidos (tono neutral).
  - Barra de distribución porcentual de salud de la cohorte mostrando la proporción visual de pedidos pagados vs en proceso vs vencidos.

---

### Componente 7: Cifras en Bolívares Reales para Cotejo Bancario (`DesgloseCanalesCard`)

#### [MODIFY] `components/kpis/desglose-canales-card.tsx`
- Para canales en moneda local (Pago Móvil, Transferencia bancaria, Efectivo Bs.):
  - Renderizar el monto en Bolívares (`ves(c.totalOriginal)`) como la cifra **primaria, grande y en negrita** (ej. `Bs 154.200,00`), facilitando la comparación inmediata con el extracto bancario.
  - Mostrar la equivalencia en USD como valor secundario (`Ref. USD: $3,628.24`).
- En el encabezado de la tarjeta:
  - Mostrar el total recaudado en USD (`Total: $XX,XXX.XX`) y al lado el total recaudado en Bolívares en bancos (`Total Bancos: Bs XX,XXX.XX`).

---

### Componente 8: Cartera Vencida por Zona con Filtros de Estado, Límite y Ordenamiento

#### [MODIFY] `app/(app)/kpis/page.tsx`
- En la sección "Cartera vencida por zona":
  - Selector de **Estado Geográfico:** `Todos`, `Carabobo`, `Aragua`.
  - Selector de **Límite de Zonas:** `Top 5`, `Top 10`, `Top 20`, `Todas` (para evitar scrolls infinitos en caso de tener cientos de zonas).
  - Selector de **Ordenamiento:** `Mayor deuda`, `Menor deuda`, `Alfabético A-Z`.
  - Búsqueda / filtro rápido de zona por texto.
  - Indicador de conteo: `Mostrando X de Y zonas con saldo vencido`.

---

## Verification Plan

### Automated Tests
1. **Tests unitarios Vitest:**
   ```bash
   npm test
   ```
   Verificar que pasen las 16 suites y se agreguen pruebas para:
   - Bandeja de la jornada en `app/(app)/page.test.tsx`.
   - Formato en Bolívares de `components/kpis/desglose-canales-card.test.tsx`.
   - Métricas de salud en `components/kpis/cohort-summary-blocks.test.tsx`.
2. **TypeScript & Lint:**
   ```bash
   npm run typecheck
   npm run lint
   ```
3. **Build de producción:**
   ```bash
   npm run build
   ```

### Manual Verification
1. **Desktop Sidebar Fija:** Abrir en navegador a resolución desktop (1280px+), desplazarse por páginas con mucho contenido (pedidos o KPIs) y comprobar que la barra lateral no se mueve, no se corta y el menú queda 100% visible permanentemente.
2. **Inicio (Inbox de la jornada):** Verificar la bandeja de actividades de hoy con filtros de Todos, Pedidos y Cobros.
3. **Filtros en Clientes:** Seleccionar Carabobo y verificar que solo aparezcan zonas de Carabobo; marcar varias zonas y ordenar por nombre A-Z y por score.
4. **Pedidos en 1 Columna:** Verificar que la lista de pedidos se despliega en una sola columna amplia y legible, y probar filtros por estado, zonas múltiples y promotores múltiples.
5. **KPIs:**
   - En el Resumen Ejecutivo, comprobar la distinción entre Clientes Activos y Reactivados.
   - En Salud de la Cartera, verificar las cifras de pedidos Pagados vs Abonando/En Curso.
   - En Desglose por Canal, verificar que los canales en Bolívares muestren el total en Bs. como cifra principal.
   - En Cartera Vencida por Zona, cambiar entre Top 5 y Top 10, filtrar por estado y ordenar alfabéticamente.
