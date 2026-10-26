# Ampliación de Mock, Simplificación de KPIs de Cohorte, Semántica de Vencimientos y Ajuste por Rol — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ampliar el mock de datos con escenarios realistas de ruta, corregir el bug de "Aún sin entregar" en pedidos pagados, simplificar el panel de 12 tarjetas de cohorte en bloques intuitivos de alto valor, renombrar y humanizar "Cobranza Preventiva" a "Vencimientos Próximos (1 a 4 días)", transformar el resumen ejecutivo en un panel visual, y ajustar la visibilidad de KPIs para que el cobrador no visualice ventas comerciales globales.

**Architecture:**
1. Enriquecer `data/mocks.ts` con más clientes en Carabobo y Aragua, pedidos en todos los estados del ciclo de crédito/contado, pagos multi-moneda USD/VES y cobros por verificar.
2. Corregir en `components/pedidos/pedido-card.tsx` la determinación de `entregado` separándola de `esCobrable`, asegurando que pedidos en `pagado_total` o con `fecha_entrega` nunca muestren "Aún sin entregar".
3. Rediseñar en `app/(app)/kpis/page.tsx` el contenedor de las 12 tarjetas de cohorte, agrupándolas en 3 bloques semánticos: *Recaudación y Cobranza*, *Riesgo y Mora*, y *Composición y Verificación*, con barras de progreso y jerarquía limpia.
4. Renombrar `AlertasPreventivasCard` a `VencimientosProximosCard` con semántica operativa clara para la calle.
5. Diseñar un componente visual `ResumenEjecutivoCard` con tarjetas de métricas destacadas, indicador de salud y texto formateado para compartir.
6. Condicionar en `app/(app)/kpis/page.tsx` el gráfico de "Ventas entregadas y cobranza por día" para que solo sea visible para gerencia (`owner`/`admin`) y supervisores, ocultándolo para el `cobrador`.

**Tech Stack:** Next.js 16 (App Router), TypeScript, Tailwind CSS v4, Lucide Icons, Vitest.

**Spec:** `docs/DECISIONES.md` (ADR-18, ADR-30, ADR-31, ADR-34, ADR-35), `docs/PRD.md`, y especificación del usuario.

## Global Constraints
- El promotor NUNCA ve montos en USD, cobros ni deudas de clientes.
- El cobrador solo ve sus pedidos morosos asignados y no debe ver gráficos de ventas comerciales globales.
- Pedidos pagados en su totalidad no deben mostrar chips erróneos de "Aún sin entregar".
- Mantener 100% passing tests, lint, typecheck y build.

## Review Focus
- Un pedido de contado con `estado = "pagado_total"` muestra su badge de pagado y nunca "Aún sin entregar".
- Un usuario con rol `cobrador` al entrar a `/kpis` no visualiza la sección de gráfico "Ventas entregadas y cobranza por día".
- La sección de cohorte en `/kpis` ya no presenta 12 tarjetas desordenadas, sino 3 tarjetas estructuradas con progreso y comparativas.
- El resumen ejecutivo contiene un scorecard visual con pills y métricas destacadas además del texto descargable.
- El mock ampliado funciona correctamente sin romper ninguna prueba existente.

---

### Task 1: Corrección del Bug en PedidoCard ("Aún sin entregar" en pedidos pagados)

**Files:**
- Modify: `components/pedidos/pedido-card.tsx:45-60, 115-130`
- Modify: `components/pedidos/pedido-card.test.tsx`

- [ ] **Step 1:** Agregar un test en `components/pedidos/pedido-card.test.tsx` con un pedido de contado pagado (`estado: "pagado_total"`, `deuda_estado: "pagado"`) y verificar que NO contenga el texto "Aún sin entregar".
- [ ] **Step 2:** Ejecutar `npm test components/pedidos/pedido-card.test.tsx` para confirmar el comportamiento.
- [ ] **Step 3:** En `components/pedidos/pedido-card.tsx`, corregir la lógica:
  `entregado = Boolean(pedido.fecha_entrega) || ["entregado", "pagado_parcial", "pagado_total", "devuelto"].includes(pedido.estado);`
  y asegurar que si `sinDeuda` es verdadero o `pedido.estado === "pagado_total"`, no se emita "Aún sin entregar".
- [ ] **Step 4:** Re-ejecutar `npm test components/pedidos/pedido-card.test.tsx` y validar que pase.

---

### Task 2: Ampliación del Mock de Datos (`data/mocks.ts`)

**Files:**
- Modify: `data/mocks.ts`

- [ ] **Step 1:** Añadir 6 nuevos clientes comerciales realistas distribuidos entre Valencia, Naguanagua, San Diego y Maracay con coordenadas GPS y teléfonos venezolanos.
- [ ] **Step 2:** Añadir pedidos representativos:
  - Pedidos de contado pagados al día siguiente de la entrega.
  - Pedidos a crédito entregados hace 12 y 13 días (en ventana de vencimiento próximo a 1-3 días).
  - Pedidos entregados hace 18 días (vencidos en rango 15-21d sin recargo).
  - Pedidos a +24 días (morosos con recargo de mora asignados a cobrador).
- [ ] **Step 3:** Añadir cobros en USD efectivo y VES pago móvil/transferencia con tasa BCV y estados verificados/sin verificar.
- [ ] **Step 4:** Ejecutar `npm test` para asegurar que las nuevas entidades enriquezcan los cálculos sin romper tests.

---

### Task 3: Simplificación y Rediseño de las 12 Tarjetas de Cohorte en KPIs

**Files:**
- Modify: `app/(app)/kpis/page.tsx:940-1010`
- Create: `components/kpis/cohort-summary-blocks.tsx`

- [ ] **Step 1:** Crear `components/kpis/cohort-summary-blocks.tsx` que reciba el objeto `bpp` y el modo (`base` | `total`), organizando los datos en 3 bloques de alto impacto:
  1. **Recaudación y Cobranza:** Facturado base/total, Cobrado al corte, Saldo pendiente, con barra porcentual de recaudación.
  2. **Salud de la Cartera y Riesgo:** Pedidos sin pagos al corte, Vencidos con saldo, Morosos (+21 días), y estado del recargo por mora (generado vs cobrado).
  3. **Composición de Venta y Verificación:** Desglose Contado vs Crédito (pedidos y montos), y % de cobros verificados en banco vs por verificar.
- [ ] **Step 2:** Reemplazar el bloque de las 12 MiniStats en `app/(app)/kpis/page.tsx` por el nuevo componente `CohortSummaryBlocks`.
- [ ] **Step 3:** Verificar la adaptabilidad en móvil y desktop con tipografía clara y sin redundancias.

---

### Task 4: Renombrar y Mejorar Semántica de "Cobranza Preventiva" $\to$ "Vencimientos Próximos"

**Files:**
- Rename / Update: `components/kpis/alertas-preventivas-card.tsx` $\to$ `components/kpis/vencimientos-proximos-card.tsx`
- Modify: `app/(app)/kpis/page.tsx`
- Modify: `lib/kpis.ts` (export alias)

- [ ] **Step 1:** Actualizar `components/kpis/alertas-preventivas-card.tsx` (o renombrar a `vencimientos-proximos-card.tsx`) con el título "Vencimientos Próximos (1 a 4 días)" y texto operativo sin jerga: *"Clientes a crédito con fecha de pago en los próximos 4 días. Realizar seguimiento previo para asegurar el cobro a tiempo."*
- [ ] **Step 2:** Actualizar importaciones en `app/(app)/kpis/page.tsx`.

---

### Task 5: Scorecard Visual para el Resumen Ejecutivo

**Files:**
- Create: `components/kpis/resumen-ejecutivo-card.tsx`
- Modify: `app/(app)/kpis/page.tsx:1160-1200`

- [ ] **Step 1:** Crear `components/kpis/resumen-ejecutivo-card.tsx` con:
  - Header con selector de descarga.
  - Scorecard en cuadrícula con métricas destacadas (Ventas entregadas, Cobranza, Cartera vencida, Clientes activos, Recompra, Índice BPP).
  - Píldoras de estado y barra de balance.
  - Bloque de texto descriptivo formateado listo para copiar o compartir.
- [ ] **Step 2:** Integrar `ResumenEjecutivoCard` en `app/(app)/kpis/page.tsx` tanto para rol promotor como para gerencia/supervisión.

---

### Task 6: Ajuste de KPIs por Rol (Restricción de Ventas para Cobradores)

**Files:**
- Modify: `app/(app)/kpis/page.tsx:1195-1225`

- [ ] **Step 1:** Modificar la condición del gráfico "Ventas entregadas y cobranza por día" en `app/(app)/kpis/page.tsx` para que solo se muestre si `user.role !== "cobrador" && user.role !== "promotor"` (es decir, solo `owner`, `admin`, `supervisor`).
- [ ] **Step 2:** Asegurar que el cobrador visualice su sección "Mi desempeño" con sus cobros diarios, efectividad sobre su cartera asignada, antigüedad de deuda de sus pedidos y cobranza por responsable.

---

### Task 7: Verificación Integral del Sistema

- [ ] **Step 1:** Ejecutar `npm test` para asegurar que todas las pruebas pasen al 100%.
- [ ] **Step 2:** Ejecutar `npm run typecheck` para validar integridad de tipos TypeScript.
- [ ] **Step 3:** Ejecutar `npm run lint` para validar cero advertencias de ESLint.
- [ ] **Step 4:** Ejecutar `npm run build` para validar el empaquetado de producción Next.js.
