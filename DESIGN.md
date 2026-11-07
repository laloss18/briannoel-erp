# DESIGN.md — Sistema de Diseño Apple-Fintech (Briannoel ERP)

> **Documento Soberano de Diseño UI/UX y Especificación Técnica de Componentes.** Define la estética, arquitectura de componentes atómicos, contratos de APIs, tokens de diseño y patrones de interacción ergonómicos para el ERP móvil en ruta de Briannoel.

---

## 1. Filosofía y Visión del Diseño

Briannoel ERP combina la **elegancia, refinamiento y precisión de Apple HIG (Human Interface Guidelines)** con la **velocidad, dinamismo y claridad visual de las mejores apps Fintech modernas** (Rial, Revolut, Apple Card, Wise).

### Principios Fundamentales
1. **Velocidad y Agilidad en Ruta:** Cada acción crítica (registrar un cobro, emitir un pedido, consultar una deuda) debe resolverse en segundos, con la menor cantidad de toques posibles y sin fatiga mental.
2. **Respiro Visual y Minimalismo:** Mucho espacio en blanco, jerarquía tipográfica contundente y eliminación radical del ruido visual (sin saturación de bordes gruesos, sombras sucias ni colores estridentes innecesarios).
3. **Ergonomía de Zona del Pulgar (Thumb Zone):** Los controles principales, teclados numéricos y acciones de confirmación se ubican en el tercio inferior de la pantalla para manejo cómodo con una sola mano.
4. **Doctrina No-Monolítica:** Queda estrictamente prohibido diseñar formularios largos y verticales con más de 3 campos apilados. Los formularios complejos se descomponen en **Monto Hero + Fila de Chips de Atributos + Bottom Sheets táctiles**.
5. **Composición Atómica Estricta (No-Redundancy):** Ninguna tarjeta, vista o modal puede declarar botones, selectores o badges inline ad-hoc. Todo se compone reutilizando exclusivamente los átomos y moléculas de `components/ui/`.
6. **Doctrina No-Hover:** En pantallas táctiles móviles, los estilos `:hover` no existen como interacción primaria. Todos los elementos interactivos se diseñan visibles por defecto y reaccionan al tacto con micro-escalado háptico `active:scale-[0.98]`.

---

## 2. Tokens de Diseño y Sistema Visual

### 2.1 Paleta de Color Semántica
- **Fondo Base (`bg-background`):** `#f4f6fb` — Superficie limpia y fresca que hace resaltar las tarjetas blancas.
- **Superficie / Tarjetas (`bg-surface`, `bg-card`):** `#ffffff` — Blanco puro con bordes nítidos de `border-border/70` (`#e2e8f0`).
- **Superficie Muted (`bg-surface-muted`):** `#eef2f8` — Fondos para cápsulas, campos de entrada suaves y toggles.
- **Texto Principal (`text-foreground`):** `#0f172a` — Slate oscuro de máximo contraste para legibilidad bajo sol intenso.
- **Texto Secundario (`text-muted`):** `#334155` / `#64748b` (`text-subtle`).
- **Marca Principal (`primary`):** `#2563eb` (Royal Blue) con estado activo `#1d4ed8` y fondo suave `#e8f0ff`.
- **Acento Fintech / Éxito (`success` / `emerald`):** `#10b981` / `#0f7a3d` — Usado para ingresos, confirmaciones y cobros al día.
- **Botón de Confirmación Háptico:** `#84cc16` / `#22c55e` — Tecla de checkmark `[ ✓ ]` de alto impacto en el teclado táctil.
- **Alerta / Mora Temprana (`warning` / `aging-warn`):** `#ea580c` / `#8a5306` — 1 a 15 días de vencimiento.
- **Mora Crítica / Peligro (`danger` / `aging-critical`):** `#b91c1c` / `#7f1d1d` — Deudas vencidas y cancelaciones.

### 2.2 Jerarquía Tipográfica
- **Fuente Sans:** `Plus Jakarta Sans`, `-apple-system`, `system-ui`.
- **Fuente Numérica y Monedaria:** `Geist Mono` / `font-mono` para montos, cifras, fechas de corte y códigos de pedido.
- **Escala:**
  - **Monto Hero:** `text-4xl` / `text-5xl font-black font-mono tracking-tight`.
  - **Títulos de Pantalla / Modales:** `text-lg` / `text-xl font-extrabold tracking-tight`.
  - **Subtítulos y Headers de Sección:** `text-xs font-bold uppercase tracking-wider text-subtle`.
  - **Cuerpo y Controles:** `text-sm font-semibold`.
  - **Piso Tipográfico General:** `text-xs font-bold` (`12px`) en tarjetas operativas, tablas y pantallas principales (validado por `tests/unit/style-guard.test.ts`).
  - **Excepción Micro-Etiquetas Atómicas:** Se permite `text-[11px]` o `text-[10px]` únicamente dentro de las primitivas atómicas `<Badge>` (`size="sm" | "micro"`) y `<Pill>` (`sublabel`) para etiquetas de estado ultra-compactas.

### 2.3 Radios y Elevaciones (Apple Style)
- **Modales y Bottom Sheets:** `rounded-t-3xl` / `rounded-3xl` (24px).
- **Tarjetas Principales (`Card`):** `rounded-2xl` (16px).
- **Botones y Campos de Entrada (`Button`, `Input`):** `rounded-xl` (12px) o `rounded-full` según contexto.
- **Pastillas, Chips y Segmentados (`Pill`, `Badge`, `CapsuleToggle`):** `rounded-full` (9999px).
- **Sombras:**
  - `shadow-soft`: `0 1px 3px rgba(15,23,42,0.05), 0 4px 12px -2px rgba(15,23,42,0.08)`.
  - `shadow-card`: `0 1px 2px rgba(15,23,42,0.04), 0 6px 16px -4px rgba(15,23,42,0.08)`.
  - `shadow-float`: `0 12px 32px -8px rgba(15,23,42,0.16)`.
  - `backdrop-blur-md`: Desenfoque de vidrio esmerilado detrás de barras de navegación, modales y drawers.

---

## 3. Catálogo Técnico y Especificación de Componentes Atómicos (`components/ui/`)

### 3.1 Primitivas Básicas (Átomos)

#### `<Button>` (`components/ui/button.tsx`)
Botón ergonómico táctil con variantes semánticas y target mínimo $\ge 44$px.
- **Props:**
  - `variant`: `"primary"` | `"secondary"` | `"outline"` | `"ghost"` | `"danger"` | `"success"` (default: `"primary"`)
  - `size`: `"sm"` (min 44px) | `"md"` (min 48px) | `"lg"` (min 56px) | `"compact"` (min 36px)
  - `fullWidth`: `boolean` (expande a ancho completo, ideal para CTAs inferiores)
  - `disabled`: `boolean` (opacidad 50%, anula escala activa)
- **Comportamiento interactivo:**
  - `active:scale-[0.98]` con transición de 160ms.
  - Anillo de enfoque `focus-visible:ring-2 focus-visible:ring-primary/25`.

#### `<Pill>` (`components/ui/pill.tsx`)
Pastilla interactiva para selección contextual flotante (cuentas, clientes, filtros).
- **Props:**
  - `label`: `ReactNode` (texto truncado principal)
  - `sublabel`: `ReactNode` (badge o monto opcional)
  - `icon`: `ReactNode` (icono en contenedor circular)
  - `chevron`: `boolean` (indicador de desplegable; rota 180° cuando `active=true`)
  - `tone`: `"default"` | `"primary"` | `"success"` | `"warning"` | `"muted"`
  - `active`: `boolean` (indica si el selector o sheet asociado está abierto)
  - Target táctil: `min-h-[44px] rounded-full`.

#### `<HeroAmountDisplay>` (`components/ui/hero-amount-display.tsx`)
Display numérico de alto impacto visual para montos monetarios dominantes.
- **Props:**
  - `currencySymbol`: `string` (`"$"` o `"Bs"`, default: `"$"`).
  - `amount`: `string | number` (formatea automáticamente con convención `1.234,56`).
  - `subtitle`: `ReactNode` (preview de conversión, ej. `≈ Bs 2.025,00 · Tasa: Bs 45,00`).
  - `badge`: `ReactNode` (indicador superior opcional, ej. `<Badge tone="danger">Egreso</Badge>`).
  - `size`: `"hero"` (`text-4xl sm:text-5xl`) | `"compact"` (`text-3xl sm:text-4xl`).

#### `<Stepper>` (`components/ui/stepper.tsx`)
Ajustador táctil de volumen y cantidades con pulsadores circulares de $\ge 44\times44$px.
- **Props:**
  - `value`: `number` (valor numérico actual).
  - `onChange`: `(value: number) => void`.
  - `min`: `number` (límite inferior, default: `0`).
  - `max`: `number` (límite superior opcional).
  - `step`: `number` (incremento/decremento, default: `1`).
  - `size`: `"md"` (botones de 44px) | `"lg"` (botones de 48px).
  - Botones reaccionan con `active:scale-90`.

#### `<CapsuleToggle>` (`components/ui/capsule-toggle.tsx`)
Conmutador deslizable en cápsula para selección binaria o ternaria (USD/VES, Contado/Crédito).
- **Props:**
  - `options`: `{ value: string; label: string; icon?: ReactNode }[]`.
  - `value`: `string`.
  - `onChange`: `(value: string) => void`.
  - `size`: `"sm"` (h-9) | `"md"` (h-11).
  - Accesibilidad W3C: Botones con `aria-pressed={isSelected}` y feedback táctil `active:scale-95`.

#### `<Badge>` (`components/ui/badge.tsx`)
Píldora semántica no interactiva para estados de pedido, cobro y salud de deuda.
- **Props:**
  - `tone`: `"neutral"` | `"primary"` | `"success"` | `"warning"` | `"danger"` | `"info"` | `"offline"`.
  - `size`: `"md"` (`text-xs`) | `"sm"` (`text-[11px]`) | `"micro"` (`text-[10px]`).

---

### 3.2 Componentes de Composición (Moléculas y Organismos)

#### `<CompactFieldRow>` (`components/ui/compact-field-row.tsx`)
Fila horizontal clave-valor para evitar apilamientos verticales innecesarios.
- **Props:**
  - `label`: `string` (etiqueta persistente a la izquierda).
  - `icon`: `ReactNode` (icono opcional).
  - `children`: `ReactNode` (input, valor o control interactivo alineado a la derecha).
  - `onClick`: `() => void` (hace la fila táctil con `active:scale-[0.99]`).

#### `<AttributeChipRow>` (`components/ui/attribute-chip-row.tsx`)
Carrusel horizontal de chips táctiles que despliegan Bottom Sheets para atributos secundarios.
- **Props:**
  - `chips`: `{ id: string; label: string; icon?: ReactNode; active?: boolean; badge?: ReactNode; onClick: () => void }[]`.

#### `<SheetDrawer>` (`components/ui/sheet-drawer.tsx`)
Cajón inferior deslizable estilo iOS para configuración de atributos secundarios y filtros.
- **Props:**
  - `open`: `boolean`.
  - `onClose`: `() => void`.
  - `title`: `string`.
  - `headerExtra`: `ReactNode` (pastilla o acción adicional en la cabecera del cajón).
  - `children`: `ReactNode`.
  - Diseño: `rounded-t-3xl`, manija superior táctil, backdrop esmerilado `backdrop-blur-xs`.

#### `<NumericKeypad>` (`components/ui/numeric-keypad.tsx`)
Teclado numérico táctil de 4 columnas ubicado en la zona del pulgar.
- **Props:**
  - `onDigit`: `(digit: string) => void`.
  - `onBackspace`: `() => void`.
  - `onClear`: `() => void`.
  - `onSubmit`: `() => void`.
  - `submitLabel`: `string`.
  - `submitDisabled`: `boolean`.
  - `layout`: `"fintech"` (botón de confirmación destacado `[ ✓ ]` en verde).

---

## 4. Reglas Estrictas de Composición y Anti-Patrones

> [!IMPORTANT]
> **Prohibición de Elementos Ad-Hoc:**
> - NUNCA utilices `<button className="...">` dentro de tarjetas o vistas cuando corresponda un `<Button variant="..." size="...">`.
> - NUNCA utilices `<span className="rounded-full bg-blue-100...">` cuando exista `<Badge tone="...">`.
> - NUNCA utilices `<div className="flex bg-gray-100 rounded-full...">` para alternar opciones cuando exista `<CapsuleToggle>`.
> - NUNCA utilices formularios de inputs apilados verticalmente con scroll cuando el patrón deba usar `<CompactFieldRow>` o `<AttributeChipRow>`.

---

## 5. El Patrón "Fintech Hero + Drawer" (Formularios Compactos)

Para pantallas de entrada rápida (cobro, pedido, gasto, arqueo):
1. **Barra Superior Limpia:** Botón circular de retroceso + Título claro + Indicador de contexto en pastilla.
2. **Conmutador de Moneda en Cápsula:** `<CapsuleToggle>` centrado (`[ Bs Bolívares | $ Dólares ]`).
3. **Hero Display de Monto:** Importe gigante centrado en `font-mono` con equivalencia en moneda alterna tenue.
4. **Selector de Entidad en Pastilla:** `<Pill>` flotante centrada bajo el monto (`[ 💼 Selecciona una cuenta ⌵ ]` o `[ 👤 Cliente ⌵ ]`).
5. **Fila de Chips de Atributos:** `<AttributeChipRow>` con chips táctiles (`[ 📅 Fecha ] [ 🏷 Categoría ] [ 🔖 Plantilla ] [ 📝 Notas ]`). Cada chip abre un `<SheetDrawer>` inferior.
6. **Teclado Táctil Integrado:** `<NumericKeypad layout="fintech">` anclado a la zona del pulgar con confirmación directa `[ ✓ ]`.

---

## 6. Heurísticas UX y Accesibilidad en Ruta

1. **Targets Táctiles $\ge 44\times44$px:** Ningún botón, chip o tecla interactiva puede medir menos de 44px de alto o ancho táctil.
2. **Feedback Háptico y Visual:** Todos los elementos interactivos reaccionan al toque con `active:scale-[0.98]` y microtransición suave de opacidad/color.
3. **Prevención de Errores (Nielsen #5):** Los montos se validan y formatean en tiempo real según la convención venezolana (`1.234,56`). Los botones de confirmación se desactivan si el monto es 0 o la entidad obligatoria no está seleccionada.
4. **Visibilidad del Estado del Sistema (Nielsen #1):** Estado de conexión (online/offline) siempre visible en cabecera sin bloquear la interacción.
