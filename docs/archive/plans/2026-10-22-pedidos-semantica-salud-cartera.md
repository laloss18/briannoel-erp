# Plan de Implementación: Reversión de Tarjetas de Pedidos, Corrección de Salud de Cartera y Optimización Semántica (80/20)

**Fecha:** 22 de Octubre de 2026  
**Entorno:** ERP PWA Briannoel (Next.js 16.3 + TypeScript)  
**Solicitante:** Dueño / Dirección General  

---

## 1. Resumen Ejecutivo del Problema y Objetivos

El presente plan atiende cuatro áreas críticas detectadas por la dirección para simplificar la interfaz, clarificar los datos para operadores no técnicos y eliminar discrepancias matemáticas:

1. **Reversión del Diseño de Tarjetas de Pedidos (`PedidoCard`):**  
   Regresar a la estructura compacta, limpia y proporcionada tanto en móvil como en web. La tarjeta anterior presentaba los datos de forma ágil (Nombre del cliente, ID/Fecha, montos destacados, volumen de cajas y badges esenciales sin bloques gigantescos ni sobredimensionamiento). Se mantiene el layout de 2 columnas en desktop (`grid grid-cols-1 md:grid-cols-2`) idéntico a `ClienteCard`.
2. **Corrección Matemática en "Salud de la Cartera":**  
   Se identificó la causa de por qué "el total de pedidos no coincide con el número de pedidos evaluados en la cohorte". La cohorte tiene $N$ pedidos entregados. Actualmente, el bloque de salud desglosaba métricas de dos dimensiones distintas que no sumaban el total:
   - Los estados mutuamente excluyentes son exactamente 4: **Pagados 100%**, **Abonando / En curso**, **Vencidos (1 a 15 días)** y **Morosos (+15 días)**. La suma de estos cuatro estados es exactamente igual al total de pedidos de la cohorte (`bpp.pedidos`).
   - Sin embargo, **"Sin abonos al corte"** se presentaba como si fuera un estado más, cuando en realidad es una condición transversal que abarca pedidos que pueden estar en curso, vencidos o morosos.
   - **Solución:** Mostrar la barra y desglose de los 4 estados canónicos cuya suma coincide al 100% con los pedidos evaluados ($N$), y reubicar "Sin abonos al corte" como un indicador de alerta complementario ("De los cuales $X$ aún no tienen ningún pago").
3. **Optimización de Textos, Tooltips y Semántica en Toda la App:**  
   Revisar y reescribir todos los textos de ayuda (`InfoHint`), descripciones de tarjetas, chips y leyendas:
   - Eliminar jerga técnica de fórmulas matemáticas complejas y reemplazar por lenguaje operativo venezolano claro ("Cobrado al corte ÷ facturado de la cohorte × 100" $\rightarrow$ "Porcentaje del dinero vendido que ya ingresó a caja hasta la fecha").
   - Eliminar textos redundantes (ej. duplicidad de chips, repeticiones de títulos en descripciones obvias).
4. **Mejoras Pareto de Alto Valor (80% de beneficio con 20% de esfuerzo):**  
   Identificar e implementar 3 optimizaciones puntuales de máximo impacto operativo para cobradores, supervisores y gerencia.

---

## 2. Diagnóstico Técnico Detallado

```mermaid
graph TD
    A[Problemas Identificados] --> B[Diseño de PedidoCard]
    A --> C[Discrepancia en Salud de Cartera]
    A --> D[Textos / Tooltips Ininteligibles]
    A --> E[Oportunidades Pareto 80/20]

    B --> B1[Regresar a estructura compacta y ágil similar a ClienteCard]
    
    C --> C1[Estados canónicos excluyentes: Pagados + Abonando + Vencidos + Morosos = Total Cohorte]
    C --> C2[Sin abonos al corte pasa a sub-indicador de alerta, no a columna de suma]

    D --> D1[Reescribir InfoHints a español operativo directo]
    D --> D2[Eliminar redundancias en chips, subtítulos y badges]

    E --> E1[Acción rápida de cobro 1-clic desde la tarjeta]
    E --> E2[Badge de alerta rápida en clientes sin visita reciente]
    E --> E3[Filtro rápido 'Mis Pendientes' para el operador activo]
```

### 2.1 Causa Raíz de la Discrepancia en "Salud de la Cartera"
En `lib/kpis.ts`:
- Cada pedido entregado en la cohorte tiene un estado único `p.estado`: `"pagado" | "en_curso" | "vencido" | "moroso"`.
- Por definición matemática:
  $$\text{bpp.pagados} + \text{bpp.enCurso} + \text{bpp.vencidos} + \text{bpp.morosos} = \text{bpp.pedidos}$$
- El error de percepción radicaba en que en `components/kpis/cohort-summary-blocks.tsx` se mostraba una tarjeta para "Sin abonos" al mismo nivel que "Vencidos" y "Morosos". Si un pedido vencido no tenía abonos, se contaba en "Vencidos" y también en "Sin abonos". Al sumar los números visuales, la cuenta no daba con el total de pedidos de la cohorte.
- **Corrección:**
  - Grupo principal exhaustivo (Total: 100% de la cohorte):
    - `Pagados 100%`: pedidos con saldo $0.
    - `Abonando / Al día`: pedidos dentro de fecha límite con o sin abono parcial.
    - `Vencidos`: 1 a 15 días de atraso.
    - `Morosos`: más de 15 días vencidos (aplica recargo 16%).
  - Indicador de riesgo transversal:
    - `Alerta: X pedidos sin ningún abono registrado` (mostrado como badge o llamada de atención en la base de la tarjeta).

---

## 3. Plan de Cambios Propuestos por Componente

### Componente 1: Reversión del Diseño de `PedidoCard`

#### [MODIFY] `components/pedidos/pedido-card.tsx`
- Revertir la estructura interna para volver al diseño compacto y ágil:
  - Encabezado: Nombre del cliente en negrita + enlace, fecha corta y código `#ID` con el menú contextual `CardMenu` en la esquina superior derecha.
  - Fila de métricas clave: en lugar de una tabla gris sobredimensionada, usar una línea compacta y limpia con:
    - Volumen: `X cajas`
    - Total: `$XX.XX`
    - Saldo pendiente: Si está pagado, badge verde `Pagado`. Si debe, monto destacado en ámbar/rojo con etiqueta directa (`Resta: $YY.YY`).
  - Badges semánticos simplificados: Tipo de venta (`Contado` / `Crédito`), Estado de entrega y estado de cobro sin textos redundantes (eliminar etiquetas como "· Aún sin entregar" cuando el estado ya dice "Captado" o "Evaluado").
  - Botón de acción principal al pie: Botón ergonómico de ancho completo en móvil o integrado a la derecha en desktop para la acción prioritaria (`Aprobar`, `Marcar entrega`, o `Cobrar $XX`).

#### [MODIFY] `app/(app)/pedidos/page.tsx`
- Mantener la grilla responsiva de 2 columnas en desktop (`grid grid-cols-1 md:grid-cols-2 gap-3.5`) y 1 columna en móvil, perfectamente homologada con `clientes/page.tsx`.

---

### Componente 2: Corrección y Claridad en "Salud de la Cartera"

#### [MODIFY] `components/kpis/cohort-summary-blocks.tsx`
- En el Bloque 2 ("Riesgo y Salud de Cartera"):
  - Mostrar en el subtítulo: `Distribución de los ${numero(bpp.pedidos)} pedidos evaluados en la cohorte:`
  - Cuadrícula de 4 estados mutuamente excluyentes que suman **exactamente el 100% de los pedidos evaluados**:
    1. **Pagados 100%:** `{numero(bpp.pagados)}` pedidos.
    2. **En curso (al día):** `{numero(bpp.enCurso)}` pedidos.
    3. **Vencidos (1 a 15 días):** `{numero(bpp.vencidos)}` pedidos.
    4. **Morosos (+15 días):** `{numero(bpp.morosos)}` pedidos.
  - Debajo, un indicador destacado de riesgo:
    - Si `bpp.sinAbonoAlCorte > 0`: Alerta en ámbar: `⚠️ ${numero(bpp.sinAbonoAlCorte)} de estos pedidos aún no registran ningún abono.`
    - Si `bpp.sinAbonoAlCorte === 0`: `✓ Todos los pedidos pendientes tienen al menos un abono registrado.`
  - De esta forma, el usuario puede sumar mentalmente $P + E + V + M = \text{Total Pedidos}$ y la cifra cuadra con precisión matemática absoluta.

---

### Componente 3: Optimización Semántica de Textos y Tooltips en Toda la App

#### [MODIFY] `components/kpis/cohort-summary-blocks.tsx`
- Reescribir descripciones:
  - Bloque 1: "Progreso de Recaudación" $\rightarrow$ "Dinero cobrado hasta hoy de los pedidos entregados en estas fechas."
  - Tooltip recargo: "Aplica únicamente al superar los 15 días de vencimiento (día 21 desde la entrega) sobre el monto sin recargo." $\rightarrow$ "Al superar 15 días vencido (día 21 desde la entrega), el sistema aplica un 16% de recargo sobre la factura original."

#### [MODIFY] `app/(app)/kpis/page.tsx`
- **Reescribir tooltips de KPIs principales (`info` de `KpiSummaryCard`):**
  - **Facturación confirmada:** "Total en dólares de los pedidos entregados en el período. No incluye pedidos pendientes de entrega ni recargos por mora."
  - **Cobranza efectiva:** "Dinero real que ingresó a caja en este período (sin importar la fecha en que se entregó el pedido)."
  - **Cartera vencida:** "Deuda de clientes cuyo plazo de crédito ya expiró al cierre del período. Incluye el recargo por mora si ya superó los 15 días de atraso."
  - **Frecuencia de clientes:** "Clientes que compraron en este período. Recompra = porcentaje que hizo 2 o más pedidos. Reactivados = clientes que tenían más de 15 días sin comprar y volvieron a pedir."
  - **BPP (Índice de Recaudación):** "Porcentaje de la venta de este grupo que ya se logró cobrar. Permite evaluar la calidad y velocidad del cobro."
  - **Ticket promedio:** "Monto promedio vendido por cada pedido despachado."
  - **Tasa de cobro a tiempo:** "Porcentaje de los pedidos que se pagaron antes o justo el día de su vencimiento."

#### [MODIFY] `components/kpis/resumen-ejecutivo-card.tsx`
- Reemplazar textos complejos por narrativa directa y ejecutiva.
- Eliminar frases redundantes como `Compraron en el período: X nuevos · Y reactivados` dentro del mismo contenedor que ya muestra `X nuevos · Y reactivados`.

#### [MODIFY] `components/kpis/proyeccion-vencimientos-card.tsx` y `components/kpis/vencimientos-proximos-card.tsx`
- Textos claros: "Muestra las facturas a crédito que vencen en los próximos días para planificar la ruta de cobro antes de que caigan en mora."

---

### Componente 4: Mejoras Pareto (80/20) de Alto Valor Operativo

1. **Acceso Rápido "Cobrar" en 1 Toque:**
   - En `PedidoCard`, si el pedido tiene saldo pendiente y el usuario tiene rol de cobro, el botón "Cobrar $XX" abre directamente el formulario de cobro precargado con el cliente, el pedido y el saldo exacto, ahorrando 3 clics y búsquedas en ruta.
2. **Badge Visual de Atención en Clientes Inactivos (`ClienteCard`):**
   - En `components/clientes/cliente-card.tsx`, resaltar con un badge sutil en ámbar `>15d sin pedido` a aquellos clientes que están en riesgo de enfriarse o que son candidatos a reactivación comercial.
3. **Resumen de Totales en Cabecera de Pedidos:**
   - En `app/(app)/pedidos/page.tsx`, mostrar un micro-contador en el subtítulo: `${numero(pedidos)} pedidos · ${numero(totalCajas)} cajas` para que el supervisor o transportista sepa al instante cuánta carga física representa la lista filtrada.

---

## 4. Plan de Verificación

```bash
npm test
npm run typecheck
npm run lint
npm run build
```
