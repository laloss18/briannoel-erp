# Reglas de Negocio, Ciclo de Deuda y KPIs Accionables — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implementar las reglas de negocio precisadas (ajuste de precio unitario al convertir contado a crédito, ciclo de deuda 1-15d activo / 15-21d vencido / +21d moroso con recargo 16%, ocultamiento estricto de cobros a promotores) y dotar al módulo de KPIs de métricas accionables de alto valor (Mora por promotor captador, Proyección de cobranza a 7 días y Alerta preventiva de pre-vencimiento).

**Architecture:** 
1. Actualizar la lógica de conversión en `lib/data/mock-provider.ts` y `lib/kpis.ts` para recalcular precio unitario y montos al pasar de contado a crédito.
2. Calibrar el ciclo de mora en `lib/config.ts`, `lib/data/mock-provider.ts` y `lib/kpis.ts`: `diasMora = 6` días post-vencimiento (día 21 desde entrega) para detonar estado moroso y recargo del 16%.
3. Blindar `app/(app)/pedidos/[id]/page.tsx` para que los promotores no visualicen cobros ni historial de pagos.
4. Extender `lib/kpis.ts` con funciones de agregación para: Desempeño y mora por promotor captador, Proyección de vencimientos a 7 días por zona, y Pedidos en alerta preventiva (días 11 a 14).
5. Integrar visualmente los nuevos KPIs en `app/(app)/kpis/page.tsx` mediante componentes modulares y tableros accionables.

**Tech Stack:** Next.js 16 (App Router), TypeScript, Tailwind CSS v4, Lucide Icons, Vitest.

**Spec:** `docs/DECISIONES.md` (ADR-18, ADR-30, ADR-31, ADR-32), `docs/PRD.md`, y especificación del usuario.

## Global Constraints
- El promotor NUNCA ve montos en USD de deuda, cobros ni historiales de pagos (`puedeVerMontos(role) === false`).
- USD es la moneda referencial; VES se calcula con tasa oficial del cobro.
- Ciclo de deuda: 1-15 días crédito activo, 15-21 días vencido, +21 días moroso con recargo 16%.
- Al convertir de contado a crédito, el precio unitario del pedido pasa al precio de crédito (`precioUnitarioCredito`) recalculando subtotal, IVA y total.
- Mantener cobertura de pruebas unitarias (`npm test`), lint (`npm run lint`), typecheck (`npm run typecheck`) y build (`npm run build`).

## Review Focus
- Conversión contado->crédito actualiza `precio_unitario_usd`, `subtotal_usd` y `monto_total_usd`.
- Pedidos con 16 a 21 días de entregados están en estado `vencido` sin recargo de mora.
- Pedidos con más de 21 días de entregados aplican recargo de mora del 16% sobre la base.
- En la vista de detalle de pedido, un usuario con rol `promotor` no puede ver la sección de pagos ni montos de saldo.
- Los nuevos KPIs (mora por promotor, proyección 7 días, alertas preventivas) devuelven valores consistentes con la cohorte y los filtros de fecha.

---

### Task 1: Actualizar Lógica de Conversión Contado a Crédito (Precio Unitario y Totales)

**Files:**
- Modify: `lib/data/mock-provider.ts:80-110`
- Modify: `lib/kpis.ts:180-230`
- Test: `lib/kpis.test.ts`

- [ ] **Step 1:** Escribir prueba unitaria en `lib/kpis.test.ts` que verifique que al convertir un pedido de contado a crédito, se aplique el recálculo con el precio unitario de crédito.
- [ ] **Step 2:** Ejecutar `npm test lib/kpis.test.ts` para verificar la prueba.
- [ ] **Step 3:** En `lib/data/mock-provider.ts`, modificar `convertirContadoVencido` para asignar `precio_unitario_usd = cfg.precioUnitarioCredito` y recalcular `subtotal_usd`, `iva_usd` y `monto_total_usd`.
- [ ] **Step 4:** En `lib/kpis.ts`, asegurar que el pedido convertido considere la base actualizada con el precio de crédito si difiere del contado.
- [ ] **Step 5:** Ejecutar `npm test lib/kpis.test.ts` y comprobar que pase.

---

### Task 2: Reclasificar Ciclo de Deuda y Recargo de Mora (+21 días)

**Files:**
- Modify: `lib/config.ts:15-30`
- Modify: `lib/data/mock-provider.ts:108-135`
- Modify: `lib/kpis.ts:5-15, 210-245`
- Test: `lib/kpis.test.ts`

- [ ] **Step 1:** Modificar `CONFIG_DEFAULTS.diasMora = 6` en `lib/config.ts` (15 días de crédito + 6 días = 21 días para entrar en mora).
- [ ] **Step 2:** Actualizar `DIA_MORA_DEFAULT = 6` en `lib/kpis.ts`.
- [ ] **Step 3:** En `lib/kpis.ts`, verificar que `diasVencido > diasMora` marque el estado `moroso` únicamente a partir de los 22 días desde la entrega (o > 6 días tras vencer el día 15).
- [ ] **Step 4:** En `lib/data/mock-provider.ts`, asegurar que `aplicarRecargoMora` ejecute el cálculo cuando `ts >= moraDesde` donde `moraDesde = sumarDias(fecha_vencimiento, 6)`.
- [ ] **Step 5:** Agregar y ejecutar tests en `lib/kpis.test.ts` para validar los 3 tramos (1-15d activo, 16-21d vencido sin recargo, +21d moroso con recargo 16%).

---

### Task 3: Blindaje Estricto de Visibilidad de Cobros para Promotores

**Files:**
- Modify: `app/(app)/pedidos/[id]/page.tsx:470-560`
- Modify: `app/(app)/clientes/[id]/page.tsx`
- Test: `components/pedidos/pedido-card.test.tsx`

- [ ] **Step 1:** En `app/(app)/pedidos/[id]/page.tsx`, envolver la sección completa de `<section> Pagos ... </section>` en `{verMontos ? ( ... ) : null}`.
- [ ] **Step 2:** Ocultar botones o menús que permitan a un promotor intentar registrar o ver cobros en el pedido.
- [ ] **Step 3:** Verificar en `app/(app)/clientes/[id]/page.tsx` que la lista de pagos recibidos y montos permanezca estrictamente oculta cuando `verMontos === false`.
- [ ] **Step 4:** Ejecutar `npm test` para asegurar que las pruebas existentes sigan pasando.

---

### Task 4: Motor de Cálculo de Nuevos KPIs en `lib/kpis.ts`

**Files:**
- Modify: `lib/kpis.ts`
- Test: `lib/kpis.test.ts`

- [ ] **Step 1:** Escribir funciones y tipos de retorno en `lib/kpis.ts`:
  - `calcularMoraPorPromotor(pedidos, cobros, config, corte)`: Agrupa por `promotor_id`, calcula pedidos entregados, pedidos morosos (+21 días sin saldar), porcentaje de mora y efectividad de cobro en plazo.
  - `calcularProyeccionVencimientos7Dias(pedidos, cobros, hoy, zonas)`: Calcula el flujo de vencimientos esperados en los próximos 7 días agrupados por día y por zona.
  - `calcularAlertasPreventivas(pedidos, cobros, hoy)`: Identifica pedidos de crédito en días 11 al 14 de su plazo (a $\le 4$ días de vencer) con saldo pendiente $\ge 80\%$.
- [ ] **Step 2:** Escribir pruebas unitarias en `lib/kpis.test.ts` para validar cada uno de los 3 cálculos con datasets simulados.
- [ ] **Step 3:** Ejecutar `npm test lib/kpis.test.ts` y validar su correcto funcionamiento.

---

### Task 5: Componentes UI y Visualización en Tablero de KPIs

**Files:**
- Create: `components/kpis/promotores-mora-card.tsx`
- Create: `components/kpis/proyeccion-vencimientos-card.tsx`
- Create: `components/kpis/alertas-preventivas-card.tsx`
- Modify: `app/(app)/kpis/page.tsx`
- Test: `components/kpis/promotores-mora-card.test.tsx`

- [ ] **Step 1:** Diseñar `PromotoresMoraCard` con semáforo visual de calidad de cartera por promotor captador (verde $\le 10\%$, ámbar $11-20\%$, rojo $> 20\%$).
- [ ] **Step 2:** Diseñar `ProyeccionVencimientosCard` mostrando el flujo de caja esperado en USD para los próximos 7 días con desglose por zona.
- [ ] **Step 3:** Diseñar `AlertasPreventivasCard` destacando los pedidos en riesgo inminente de vencer (días 11 a 14) con botón de enlace directo al pedido/cliente.
- [ ] **Step 4:** Integrar los 3 componentes en `app/(app)/kpis/page.tsx` con tabs o secciones ordenadas con alta jerarquía visual y responsive.
- [ ] **Step 5:** Verificar responsive design en móvil (< 768px) y desktop ($\ge$ 768px).

---

### Task 6: Verificación Integral del Sistema

- [ ] **Step 1:** Ejecutar `npm test` para asegurar que todas las suites pasen al 100%.
- [ ] **Step 2:** Ejecutar `npm run typecheck` para validar integridad de tipos.
- [ ] **Step 3:** Ejecutar `npm run lint` para validar estándares de código.
- [ ] **Step 4:** Ejecutar `npm run build` para validar el empaquetado de producción Next.js.
