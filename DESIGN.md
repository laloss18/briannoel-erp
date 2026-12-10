# DESIGN.md — Manual de Marca y Sistema de Diseño Neo-Fintech Editorial Cálido (Briannoel ERP)

> **Fuente Única de Verdad Visual y de Marca.** Define la atmósfera, paleta de colores semántica, tipografía, pesos permitidos, geometría, tokens Tailwind v4 (`app/globals.css`), componentes atómicos (`components/ui/`) y reglas de cumplimiento automático (`tests/unit/style-guard.test.ts`).

---

## 1. Atmósfera, Filosofía y Política de Tema

Briannoel ERP adopta el lenguaje **Neo-Fintech Editorial Cálido** inspirado en **Mercury, Wise y Ramp**, combinando superficies de papel piedra cálido (`#F7F6F2`), tinta carbón profunda (`#111315`), acento **Índigo Profundo (`#3730A3`)** y verde financiero **Esmeralda Bosque (`#0D6E4F`)**, optimizado para **venta de campo en ruta bajo luz solar directa** y gestión financiera de alta densidad en escritorio.

### Reglas Absolutas de Identidad
1. **Solo Modo Claro Editorial (High Solar Contrast):** La aplicación opera exclusivamente en modo claro cálido de alto contraste. Queda **estrictamente prohibido** usar variantes `dark:` en cualquier archivo de `components/` o `app/` (verificado por `style-guard.test.ts`). El único modo alterno soportado es `@media print` para la Hoja de Ruta / Cartera PDF.
2. **Velocidad y Agilidad en Ruta:** Cada acción crítica (registrar un cobro, emitir un pedido, consultar una deuda) se resuelve en segundos, con mínimos toques y sin fatiga visual ni popovers ocultos innecesarios.
3. **Vista Híbrida Conmutable (Tarjetas en Móvil + Libro Mayor en Desktop):** Los módulos transaccionales (`/pedidos`, `/cobros`, `/clientes`, `/flujo-efectivo`, `/nominas`, `/usuarios`) ofrecen tarjetas compactas táctiles en móvil y permiten conmutar en escritorio (`>= 1024px` / `lg:`, o `>= 768px` según módulo) hacia una tabla financiera estilo Mercury (`<DataLedgerTable>`).
4. **Ergonomía de Zona del Pulgar (Thumb Zone):** Controles principales, teclados numéricos y confirmaciones se ubican en el tercio inferior de la pantalla para uso con una mano.
5. **Doctrina No-Monolítica:** Prohibido apilar más de 3 campos verticales tradicionales. Los formularios se descomponen en **Monto Hero + Fila de Chips de Atributos + Bottom Sheets táctiles**.
6. **Composición Atómica Estricta:** Prohibido declarar botones, badges, toggles o campos ad-hoc cuando exista una primitiva en `components/ui/`.
7. **Doctrina No-Hover:** En pantallas táctiles móviles los estados `:hover` no son interacción primaria; todo elemento interactivo es visible por defecto y responde al tacto con `active:scale-[0.98]`.

---

## 2. Paleta de Color Semántica y Roles

> [!IMPORTANT]
> **Prohibición de Colores Crudos:** Nunca uses clases de paleta genérica de Tailwind (`text-slate-*`, `bg-blue-*`, `text-emerald-*`, `bg-purple-*`, `bg-gray-*`, etc.) ni valores hexadecimales directos (`#...`) en JSX/TSX. Usa exclusivamente los tokens semánticos definidos en `app/globals.css`.

### 2.1 Superficies, Fondos y Bordes (Editorial Warm Stone)
| Nombre Descriptivo | Hex | Token CSS (`app/globals.css`) | Clases Tailwind | Rol Funcional |
|---|---|---|---|---|
| **Fondo Base (Warm Alabaster)** | `#f7f6f2` | `--color-background` | `bg-background` | Lienzo principal editorial cálido; reduce el deslumbramiento solar y hace resaltar las tarjetas blancas. |
| **Superficie Pura (Editorial White)** | `#ffffff` | `--color-surface` / `--color-card` | `bg-surface`, `bg-card` | Tarjetas, tablas financieras, modales, drawers y contenedores elevados. |
| **Superficie Atenuada (Warm Sand Mist)** | `#efece6` | `--color-surface-muted` | `bg-surface-muted` | Cápsulas inactivas, cabeceras de tabla, fondos de chips y campos suaves. |
| **Superficie Hover / Táctil (Subtle Ivory)** | `#faf9f5` | `--color-surface-hover` | `bg-surface-hover` | Realce sutil en filas de tabla interactivas o estados activos leves. |
| **Superficie Neutral Suave** | `#f2efe9` | `--color-neutral-soft` | `bg-neutral-soft` | Badges y pastillas neutras secundarias. |
| **Borde Nítido (Crisp Warm Stone)** | `#e4e1da` | `--color-border` | `border-border` | Delimitación limpia de tarjetas y celdas de libro mayor. |
| **Borde Fuerte (Strong Stone Divider)** | `#cbc6bc` | `--color-border-strong` | `border-border-strong` | Divisores marcados, scrollbars e inputs en foco neutro. |

### 2.2 Jerarquía de Texto (Contraste Solar WCAG AA/AAA)
| Nombre Descriptivo | Hex | Token CSS | Clases Tailwind | Rol Funcional |
|---|---|---|---|---|
| **Tinta Principal (Deep Carbon Ink)** | `#111315` | `--color-foreground` | `text-foreground` | Títulos, montos, nombres de cliente y datos críticos. |
| **Tinta Secundaria (Editorial Slate)** | `#4a4d52` | `--color-muted` | `text-muted` | Descripciones, metadatos relevantes y texto de apoyo. |
| **Tinta Terciaria (Warm Pewter)** | `#767a80` | `--color-subtle` | `text-subtle` | Placeholders, sublabels, fechas relativas y encabezados de columna. |

### 2.3 Marca y Estados Semánticos
| Nombre Descriptivo | Hex (Texto / Fondo / Borde) | Tokens CSS | Clases Tailwind | Rol Funcional |
|---|---|---|---|---|
| **Marca Principal (Mercury Indigo)** | `#3730a3` / `#eef0ff` / `#c7d2fe` | `--color-primary`, `--color-primary-dark` (`#2e2787`), `--color-primary-soft`, `--color-primary-border` | `bg-primary`, `text-primary`, `bg-primary-soft`, `border-primary-border` | CTA principal, links activos, foco y selección. Texto sobre `bg-primary`: `text-primary-foreground` (`#ffffff`). |
| **Emblema Corporativo (Trigo Ámbar)** | `#f59e0b` | `--color-brand-amber` | `var(--color-brand-amber)` | Fondo dorado exclusivo del icono de marca (`<BrandIcon />`) de Brian Noel C.A. |
| **Éxito / Cobro al Día (Forest Emerald)** | `#0d6e4f` / `#e6f5ef` / `#a7f3d0` | `--color-success`, `--color-success-soft`, `--color-success-border` | `text-success`, `bg-success-soft`, `border-success-border` | Pagos confirmados, pedidos pagados, ingresos positivos. |
| **Confirmación Háptica (Action Emerald)** | `#0f7a56` / `#d1fae5` | `--color-confirm`, `--color-confirm-dark` (`#0b5e42`), `--color-confirm-soft` | `bg-confirm`, `text-confirm`, `bg-confirm-soft` | Tecla de confirmación `[ ✓ ]` en el teclado Fintech y acciones de cierre positivo. |
| **Advertencia (Warm Amber Ochre)** | `#92400e` / `#fef3c7` / `#fde68a` | `--color-warning`, `--color-warning-soft`, `--color-warning-border` | `text-warning`, `bg-warning-soft`, `border-warning-border` | Pendientes de verificación, pagos parciales, alertas moderadas. |
| **Peligro / Error (Editorial Crimson)** | `#b91c1c` / `#fee2e2` / `#fecaca` | `--color-danger`, `--color-danger-soft`, `--color-danger-border` | `text-danger`, `bg-danger-soft`, `border-danger-border` | Errores de validación, cancelaciones, egresos y acciones destructivas. |
| **Información (Deep Cobalt)** | `#1e40af` / `#dbeafe` / `#bfdbfe` | `--color-info`, `--color-info-soft`, `--color-info-border` | `text-info`, `bg-info-soft`, `border-info-border` | Notas informativas, estados de tránsito y entregas. |
| **Offline / Neutral (Warm Ash)** | `#4a4d52` / `#efece6` | `--color-offline`, `--color-offline-soft` | `text-offline`, `bg-offline-soft` | Indicadores sin conexión y cola de sincronización pendiente. |
| **Mora Temprana (Aging Warn)** | `#ea580c` / `#c2410c` / `#ffedd5` | `--color-aging-warn`, `--color-aging-warn-text`, `--color-aging-warn-soft` | `text-aging-warn-text`, `bg-aging-warn-soft` | Deudas con 1 a 15 días de vencimiento. |
| **Mora Crítica (Aging Critical)** | `#7f1d1d` / `#fee2e2` | `--color-aging-critical`, `--color-aging-critical-soft` | `text-aging-critical`, `bg-aging-critical-soft` | Deudas con +15 días de mora o recargo aplicado. |

---

## 3. Tipografía y Jerarquía Estricta de Pesos

### 3.1 Familias Tipográficas
- **Sans Principal (`font-sans`):** `Geist`, `-apple-system`, `system-ui`, `sans-serif` (`--font-geist-sans`).
- **Numérica / Monetaria (`font-mono`):** `Geist Mono` (`--font-geist-mono`) — obligatoria para montos (`$ 120,00`), tasas, códigos de pedido, fechas de corte y contadores KPI.

### 3.2 Política de Pesos (4 Pesos Base + Hero Display)
Para mantener ritmo visual consistente, **solo se permiten 4 pesos base** en toda la interfaz, más `font-extrabold` reservado únicamente para montos Hero. Queda **prohibido** usar `font-black` (`900`), `font-light` (`300`), `font-extralight` (`200`) o `font-thin` (`100`).

| Peso | Clase Tailwind | Uso Permitido |
|---|---|---|
| **400** | `font-normal` | Texto largo de ayuda, notas secundarias y párrafos descriptivos. |
| **500** | `font-medium` | Cuerpo estándar, opciones de menú, placeholders y metadatos. |
| **600** | `font-semibold` | Labels de campos, ítems de lista, controles interactivos y tabs. |
| **700** | `font-bold` | Títulos de pantalla/modal, headers de sección (`uppercase`), botones CTA, badges y KPIs en tarjetas. |
| **800** | `font-extrabold` | **Exclusivo** para **Hero Display** de montos dominantes (`HeroAmountDisplay`) y cifras hero de portada. |

### 3.3 Escala Tipográfica y Piso Mínimo
- **Piso Tipográfico Operativo:** Mínimo `text-xs` (`12px`) en toda la UI operativa (verificado por `tests/unit/style-guard.test.ts`, incluyendo `badge.tsx` y `pill.tsx`).
- **Inputs Móviles:** Todos los `input`, `select` y `textarea` mantienen `font-size: 16px` en `app/globals.css` para prevenir zoom automático en iOS.

| Nivel | Clases Recomendadas |
|---|---|
| **Hero Monto** | `text-4xl sm:text-5xl font-extrabold font-mono tracking-tight` |
| **Hero Compacto / KPI Principal** | `text-2xl sm:text-3xl font-extrabold font-mono tracking-tight` |
| **Título de Pantalla / Modal** | `text-lg sm:text-xl font-bold tracking-tight text-foreground` |
| **Título de Tarjeta / Entidad** | `text-base font-bold text-foreground` |
| **Cuerpo / Valor de Campo** | `text-sm font-semibold text-foreground` |
| **Header de Sección / Subtítulo** | `text-xs font-bold uppercase tracking-wider text-subtle` |
| **Etiqueta / Metadato** | `text-xs font-medium text-muted` |

---

## 4. Geometría, Radios, Elevación e Impresión

### 4.1 Radios (Mercury Editorial Style)
- **Bottom Sheets (`SheetDrawer`):** `rounded-t-[28px]` en móvil y `md:rounded-3xl` (`24px`, `--radius-sheet`) en escritorio; **Modales (`Modal`):** `rounded-3xl`.
- **Tarjetas Principales y Tablas (`Card`, `DataLedgerTable`):** `rounded-2xl` (`16px`, `--radius-card`).
- **Botones e Inputs (`Button`, `Input`, `Select`, `Textarea`):** `rounded-[10px]` (`--radius-button` / `--radius-input`) o `rounded-full` para CTAs en cápsula.
- **Pastillas, Chips y Segmentados (`Pill`, `Badge`, `CapsuleToggle`):** `rounded-full` (`9999px`, `--radius-pill`).

### 4.2 Sombras y Desenfoque (`app/globals.css`)
- `--shadow-soft`: `0 1px 2px rgba(17, 19, 21, 0.04)` — botones elevados y barras flotantes.
- `--shadow-card`: `0 1px 2px rgba(17, 19, 21, 0.03)` — tarjetas de contenido y tablas financieras (complementado con borde `1px` `border-border`).
- `--shadow-popover`: `0 10px 28px -6px rgba(17, 19, 21, 0.14)` — menús contextuales y popovers.
- `--shadow-float`: `0 12px 32px -8px rgba(17, 19, 21, 0.16)` — modales, drawers y FAB.
- `backdrop-blur-md`: Vidrio esmerilado cálido detrás de barras de navegación, modales y drawers.

### 4.3 Impresión (`@media print`)
Para la Hoja de Ruta / Cartera PDF, `app/globals.css` fuerza fondo `#ffffff`, texto `#000000`, `10pt`, oculta navegación (`.no-print`) y evita cortes de página dentro de `.route-client-card`.

---

## 5. Catálogo Técnico de Primitivos (`components/ui/`)

### 5.1 Primitivas Básicas (Átomos)
- **`<Button>` (`button.tsx`):** `variant` (`"primary" | "secondary" | "outline" | "ghost" | "danger" | "success"`), `size` (`"sm"` ≥44px | `"md"` ≥48px | `"lg"` ≥56px | `"compact"` 36px solo desktop/toolbar), `fullWidth`, `disabled`. Feedback `active:scale-[0.98]`.
- **`<Pill>` (`pill.tsx`):** Pastilla interactiva (`label`, `sublabel`, `icon`, `chevron`, `tone`, `active`).
- **`<HeroAmountDisplay>` (`hero-amount-display.tsx`):** Display monetario dominante (`currencySymbol: string`, `amount`, `subtitle`, `badge`, `size: "hero" | "compact"`).
- **`<Stepper>` (`stepper.tsx`):** Ajustador táctil de cantidades con pulsadores circulares (`sm` / `md`).
- **`<CapsuleToggle>` (`capsule-toggle.tsx`):** Conmutador en cápsula para selección binaria/ternaria (`USD/EUR`, `Contado/Crédito`, pestañas).
- **`<Badge>` (`badge.tsx`) y `<Chip>` (`chip.tsx`):** Píldoras semánticas para estados de pedido, cobro y deuda (`text-xs` mínimo).
- **`<Avatar>` (`avatar.tsx`), `<BrandIcon>` (`brand-icon.tsx`), `<IdChip>` (`id-chip.tsx`), `<InfoHint>` (`info-hint.tsx`), `<Spinner>` (`spinner.tsx`), `<Skeleton>` (`skeleton.tsx`).**

### 5.2 Formularios, Listas y Contenedores (Moléculas y Organismos)
- **`<Field>`, `<Input>`, `<Select>`, `<Textarea>` (`field.tsx`, `input.tsx`):** Controles base estilizados con tokens editoriales y `font-size: 16px` en móvil.
- **`<Combobox>`, `<ComboboxCreatable>`, `<InlineCalendar>`, `<EntityMultiSelect>`, `<ProfileMultiSelect>`, `<ZoneMultiSelect>`, `<SearchableListPopover>`:** Selectores buscables y multi-selección.
- **`<CompactFieldRow>` (`compact-field-row.tsx`):** Fila horizontal clave-valor (`label`, `icon`, `children`, `onClick`).
- **`<AttributeChipRow>` (`attribute-chip-row.tsx`):** Carrusel horizontal de chips táctiles con `.scroll-fade-x`.
- **`<NumericKeypad>` (`numeric-keypad.tsx`):** Teclado numérico táctil de 4 columnas en zona de pulgar con confirmación `--color-confirm`.
- **`<Card>` (`card.tsx`), `<Modal>` (`modal.tsx`), `<SheetDrawer>` (`sheet-drawer.tsx`), `<Popover>` (`popover.tsx`), `<ActionMenu>` (`action-menu.tsx`), `<ReasonConfirmModal>` (`reason-confirm-modal.tsx`).**
- **`<DataLedgerTable>` (`data-ledger-table.tsx`) y `<ViewModeToggle>` (`view-mode-toggle.tsx`):** Tabla financiera editorial y conmutador de vista `cards` / `table`.
- **`<PageHeader>`, `<FilterSearchBar>`, `<ActiveFilterChipsBar>`, `<EmptyState>`, `<StatusBanner>`, `<ContactActions>`, `<ContactDropdown>`, `<Chart>`, `<ToastContainer>`, `<SyncConflictToast>`.**

---

## 6. Reglas Estrictas de Composición (Do / Don't)

> [!IMPORTANT]
> **Anti-Patrones Prohibidos:**
> - **Don't:** `<button className="bg-blue-600 text-white ...">` → **Do:** `<Button variant="primary" size="...">`
> - **Don't:** `<span className="rounded-full bg-blue-100 text-blue-700 ...">` → **Do:** `<Badge tone="primary">`
> - **Don't:** `<div className="flex bg-gray-100 rounded-full ...">` → **Do:** `<CapsuleToggle ... />`
> - **Don't:** `text-slate-500`, `bg-emerald-50`, `bg-purple-500`, `dark:bg-slate-900`, `font-black`, `text-[#3730a3]` → **Do:** `text-subtle`, `bg-success-soft`, `bg-info`, `font-bold`/`font-extrabold`, `text-primary`.
> - **Don't:** Ocultar el nombre del cliente tras un icono `(i)` en tarjetas operativas → **Do:** Mostrar el cliente y referencia directamente en la cabecera de la tarjeta.
> - **Don't:** Formularios largos apilados verticalmente → **Do:** `<HeroAmountDisplay>` + `<AttributeChipRow>` + `<CompactFieldRow>` + `<SheetDrawer>`.

---

## 7. Estándar Visual Noviembre 2026 — Geist + Stripe Precision + Emil Motion

- **Superficies de Precisión (Geist/Stripe):** Tarjetas en reposo con borde nítido `1px` (`border-border`) y sombra mínima (`--shadow-card`).
- **Cabeceras de Tarjeta en 2 Líneas:** Prohibido comprimir icono, título, badge, monto y acción en una única fila si provoca truncamiento. Los títulos muestran su nombre completo en la primera línea y metadatos/cifras debajo.
- **Scroll Affordance Hints (`.scroll-fade-x`):** Toda barra horizontal de filtros o pestañas utiliza máscara CSS con fading edges (`animation-timeline: scroll(self inline)`) y `no-scrollbar`, evitando barras de scroll nativas visibles en móvil.
- **Disciplina de Movimiento (`emil-design-eng`):** Cero animación en cambios frecuentes de filtros/tabs; `active:scale-[0.97]` en botones/chips; popovers originados desde su trigger (`150ms ease-out`); respeto estricto de `prefers-reduced-motion`.
- **Ergonomía Táctil Estricta (`>= 44x44px`):** Todo control interactivo en móvil garantiza al menos `44×44px` de área táctil (los controles menores a 44px detectados en auditoría están registrados en [`2026-11-28_DRIFT_REPORT.md`](docs/decisions/2026-11-28_DRIFT_REPORT.md)).
