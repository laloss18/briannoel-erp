# Plan de Implementación: Optimización de Layouts Desktop, KPIs Avanzados, Identificador de Recibos y Mock Data de 180 Días

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Optimizar la experiencia desktop/web y móvil del ERP, incorporar identificadores de recibo (`REC-XXXXX`) en cobros, enriquecer los KPIs con desglose por canal y escalas legibles, corregir solapamiento de etiquetas en cartera vencida y vista de actividad para gerencia, y generar un mock de datos robusto para 180 días de operación continua (~150 cajas/semana, ~30 cajas/día, >40 zonas).

**Architecture:** 
1. **Layout & Ergonomía Desktop:** Rediseño del `SideNav` con ancho confortable (`w-64`), navegación con scroll independiente (`overflow-y-auto`), tipografía aumentada y perfil anclado sin cortes inferiores; contenedor principal optimizado para pantallas panorámicas (`max-w-7xl`).
2. **Trazabilidad de Cobros (Recibos):** Extensión de la interfaz `Cobro` con `numero_recibo` (`REC-XXXXX`), generación automática secuencial en `MockDataProvider` y visualización mediante badge destacado en listados y tarjetas.
3. **Módulo de KPIs y Gráficos:**
   - Creación de `DesgloseCanalesCard` con recaudación en USD y moneda original, volumen de transacciones y tasa de verificación por canal de pago.
   - Refactorización responsiva de `CohortAnalysisTable`: tabla completa en desktop y tarjetas apiladas fluidas en móvil.
   - Solución del solapamiento en `BarChart` y adición de escalas numéricas Y visibles en `BarChart` y `LineChart`.
   - Soporte de "Mi actividad" para `owner` y `admin` con las curvas diarias de ventas despachadas y cobranzas consolidadas.
4. **Generador Determinista de 180 Días:** Módulo generador en `data/mocks.ts` que simula 180 días con estacionalidad, 42 zonas geográficas (>20 en Carabobo y >20 en Aragua), 60+ clientes y ~1,000 pedidos respetando 30 cajas/día, 150 cajas/semana y 10-18 cajas por promotor.

**Tech Stack:** Next.js 16.3 (App Router), TypeScript 5.x, Tailwind CSS v4, Lucide Icons, Vitest.

---

## Global Constraints

- Moneda de referencia: USD; VES calculada con tasa histórica referencial.
- Regla de oro de cobros: Cobros editables y borrables solo por `owner`/`admin`; promotores nunca ven montos ni KPIs financieros.
- Roles ENUM: `owner`, `admin`, `supervisor`, `cobrador`, `promotor` (en español y snake_case).
- Tipografía accesible (WCAG AA) con target táctil mínimo de 44x44px.
- Todos los tests unitarios existentes (14 suites, 42 tests) deben mantenerse en verde y añadir cobertura para las nuevas funcionalidades.

---

## Review Focus

1. **Rendimiento con 180 días de datos:** El generador de datos debe ser computado o generado estáticamente de forma determinista para que la app no sufra demoras de carga en el navegador móvil o desktop.
2. **Legibilidad de gráficos en pantallas pequeñas y grandes:** Las escalas Y y las etiquetas de zonas largas deben verse nítidas sin truncamientos agresivos ni colisiones tipográficas.
3. **Consistencia de identificadores de recibo:** Todo cobro existente y nuevo debe poseer un `numero_recibo` legible y único.
4. **Visibilidad por rol en Mi Actividad:** La gerencia (owner/admin) debe ver el balance de operaciones diario sin alterar la vista enfocada del cobrador o promotor.
5. **Responsividad en CohortAnalysisTable:** En pantallas < 768px no debe obligar a scroll horizontal ciego.

---

## Proposed Changes

### Componente 1: Layout Desktop y Menú Lateral (`SideNav` y `AppShell`)

#### [MODIFY] `components/app/side-nav.tsx`
- Aumentar el ancho del sidebar a `w-64` (256px) para dar aire a los nombres y rutas.
- Modificar el contenedor a `flex flex-col h-dvh sticky top-0 border-r border-border bg-surface`.
- Hacer que la lista de enlaces `<nav>` tenga `flex-1 overflow-y-auto py-2 px-3 space-y-1` para que al hacer scroll nunca se oculte el menú ni se quede incompleto.
- Aumentar el tamaño de fuente de los enlaces de `text-sm` a `text-[15px]` con mayor separación táctil/cursor (`min-h-12`).
- Mantener la tarjeta de perfil en el pie del sidebar (`shrink-0 p-3 border-t border-border/50`) con avatar y rol bien legibles.

#### [MODIFY] `components/app/app-shell.tsx`
- Ajustar el ancho máximo del contenedor principal a `max-w-7xl` para aprovechar monitores panorámicos de oficina y desktop manteniendo ergonomía.

---

### Componente 2: Identificador de Recibos en Pagos (`numero_recibo`)

#### [MODIFY] `types/index.ts`
- Agregar campo opcional/requerido `numero_recibo: string` a la interfaz `Cobro` (ej. `"REC-00104"`).

#### [MODIFY] `lib/data/provider.ts` y `lib/data/mock-provider.ts`
- En `MockDataProvider.createCobro`: generar automáticamente `numero_recibo: \`REC-\${String(this.cobros.length + 1).padStart(5, "0")}\``.
- En `data/mocks.ts`: asegurar que todos los cobros del mock cuenten con su `numero_recibo`.

#### [MODIFY] `app/(app)/cobros/page.tsx`
- En la tarjeta de cada cobro, mostrar de forma destacada el chip del recibo:
  `<span className="font-mono text-xs font-bold text-primary bg-primary-soft px-2 py-0.5 rounded-md">{c.numero_recibo}</span>`.
- Permitir buscar cobros por su número de recibo en la barra de búsqueda de cobros.

---

### Componente 3: Gráficos con Escalas y Solución a Labels Solapados

#### [MODIFY] `components/ui/chart.tsx`
- **Escalas numéricas en el eje Y:**
  - Agregar margen izquierdo `padLeft = 44` en `BarChart` y `LineChart`.
  - Renderizar 3 marcas de escala en el eje Y (`max`, `max / 2`, `0`) formateadas con `formatValor`.
  - Dibujar líneas guía punteadas asociadas a las marcas de escala.
- **Labels en BarChart (Evitar solapamiento):**
  - Si las etiquetas de las barras son largas o hay más de 5 elementos, truncar las etiquetas con tooltip/título nativo, o renderizar etiquetas inclinadas a -35° con `textAnchor="end"`.
  - Añadir soporte para variante horizontal o modo ranking para categorías (zonas/estados).

#### [MODIFY] `app/(app)/kpis/page.tsx`
- Para "Cartera vencida por zona / estado": implementar una vista de barras de clasificación horizontal estilizadas con Tailwind, donde el nombre de la zona aparece a la izquierda sin límite artificial de espacio y la barra con el monto en USD a la derecha. Esto erradica al 100% el solapamiento en cualquier resolución.

---

### Componente 4: Desglose de Recaudación por Canal de Pago

#### [NEW] `components/kpis/desglose-canales-card.tsx`
- Crear tarjeta visual que analiza los cobros del período seleccionado y desglosa:
  - **Efectivo USD:** total USD, % del total, transacciones.
  - **Pago Móvil (VES):** total USD, total Bs., % del total, transacciones y % verificado.
  - **Transferencia Bancaria (VES):** total USD, total Bs., % del total, transacciones y % verificado.
  - **Efectivo Bs:** total USD, total Bs., transacciones.
  - **Zelle / Binance:** si existen registros.
- Barra de distribución porcentual con colores semánticos por canal.

#### [MODIFY] `app/(app)/kpis/page.tsx`
- Integrar `<DesgloseCanalesCard cobros={cobrosPeriodo} tasaBcvActual={tasaActual} />` en la sección de recaudación y cobranzas para roles autorizados (`esGerencia || supervisor || cobrador`).

---

### Componente 5: Optimización Móvil de Cobranza por Responsable

#### [MODIFY] `components/kpis/cohort-analysis-table.tsx`
- Conservar la tabla estructurada para pantallas medianas y grandes (`hidden md:block`).
- Añadir vista adaptativa para móviles (`md:hidden`) compuesta por tarjetas compactas y visuales para cada responsable:
  - Nombre y badge de rol (`Cobrador` / `Supervisor`).
  - Barra de progreso de cumplimiento (`% Cumplimiento` en verde/amarillo/rojo).
  - Indicadores clave: Cobrado, Facturado, Pendiente y BPP ($/ped.).
  - Botón de acción para "Reasignar" si aparece como "Sin asignar".

---

### Componente 6: Actividad Diaria para Rol Dueño y Administrador

#### [MODIFY] `app/(app)/kpis/page.tsx`
- En la sección "Mi actividad", agregar la condición para `esGerencia` (`owner` y `admin`):
  - Gráfico de **Ventas despachadas por día** (unidades y USD).
  - Gráfico de **Cobranza diaria recaudada** (USD).
- Ahora el dueño y administrador ven el pulso diario de operaciones de la empresa en lugar de una sección en blanco.

---

### Componente 7: Mock Data Extendido para 180 Días de Operación

#### [MODIFY] `data/mocks.ts`
- **Zonas geográficas (>20 por estado):**
  - Carabobo (22 zonas): Valencia Norte, Prebo, El Viñedo, San Blas, Los Sauces, La Candelaria, La Isabelica, Naguanagua Centro, La Granja, Tazajal, Bárbula, San Diego Pueblo, El Remanso, Valle Verde, Guacara Centro, Yagua, Ciudad Alianza, Los Guayos, Puerto Cabello Centro, Cumboto Norte, Morón Centro, Tocuyito.
  - Aragua (22 zonas): Maracay Centro, Las Delicias, La Soledad, Calicanto, San Jacinto, Caña de Azúcar, Piñonal, Santa Rosa, San Agustín, Turmero Centro, San Mateo, Cagua Centro, Corinsa, La Victoria Centro, Las Mercedes, El Consejo, Palo Negro, Santa Rita, Santa Cruz, El Limón, La Coromoto, San Casimiro.
- **Clientes (60+ clientes):** Distribuidos en las 44 zonas, con datos comerciales realistas.
- **Pedidos (180 días):**
  - Generación determinista para ~130 días laborables de ruta.
  - Promedio diario de 30 cajas (entre 26 y 34 cajas/día).
  - Promedio semanal de 150 cajas.
  - Entre 10 y 18 cajas por promotor (Ana López y Gabriela Díaz).
  - Distribución entre contado (40%) y crédito (60%).
  - Estados realistas: pedidos antiguos pagados, ventana de vencidos de 15-21 días, morosos +21 días con recargo del 16%, pedidos en curso (11-14 días), pedidos de contado en ventana de 3 días y pedidos de hoy.
- **Cobros con número de recibo:**
  - Cobros asociados a pedidos entregados en diversas monedas y métodos de pago.
  - Atribución explícita (`cobrador_id`, `supervisor_id`, `registrado_por`).
  - Cada cobro con su correlativo `numero_recibo` (`REC-00001` a `REC-XXXXX`).

---

## Verification Plan

### Automated Tests
1. `npm test`: Verificar que todas las suites existentes sigan pasando (14 suites, 42 tests).
2. Crear nuevos tests unitarios:
   - `components/kpis/desglose-canales-card.test.tsx`: Verifica cálculo y render del desglose por método de pago.
   - `components/kpis/cohort-analysis-table.test.tsx`: Verifica que renderice tanto la vista desktop como la vista móvil sin errores.
   - `components/ui/chart.test.tsx`: Verifica la presencia de escalas Y y la ausencia de solapamiento en etiquetas.
3. Ejecutar suite completa:
   ```bash
   npm test
   npm run typecheck
   npm run lint
   npm run build
   ```

### Manual Verification
1. **Desktop/Web Sidebar:** Abrir la app en resolución de escritorio (1280px+), verificar que el menú lateral mida 256px (`w-64`), letra grande y legible, scroll independiente sin cortarse al fondo, y perfil anclado.
2. **Listado de Cobros:** Ir a `/cobros`, verificar que cada tarjeta muestra el identificador de recibo en formato `REC-XXXXX` y que se puede filtrar por número de recibo.
3. **KPIs Móvil y Desktop:**
   - En `/kpis`, cambiar tamaño de pantalla a móvil (<768px): verificar que "Cobranza por responsable" se presenta en tarjetas legibles y ergonómicas.
   - Verificar la tarjeta "Desglose por canal de recaudación" con montos en USD, Bs. y porcentaje de verificación.
   - Verificar que los gráficos muestran su escala Y (valores en el eje vertical).
   - Verificar que en "Cartera vencida por zona" las zonas no se solapan.
   - Iniciar sesión como `owner` o `admin` y verificar que en "Mi actividad" se muestran los gráficos de actividad diaria de la empresa.
4. **Mock Data de 180 días:** En KPIs, seleccionar rango "Mes" o fechas personalizadas de hace 3, 4 o 5 meses y verificar que se reflejan despachos de ~30 cajas/día y ~150 cajas/semana de forma consistente.
