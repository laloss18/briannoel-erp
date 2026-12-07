# Reglas de Arquitectura y UI del Frontend

> Complemento operativo de [`DESIGN.md`](../DESIGN.md), verificado automáticamente por `tests/unit/style-guard.test.ts`.

1. **Sistema de Tokens Estricto (Solo Modo Claro):** Prohibido usar variantes `dark:`, valores hex/rgb inline en JSX/TSX o clases de paleta genérica de Tailwind (`bg-blue-*`, `text-slate-*`, `bg-emerald-*`, `bg-gray-*`). Consumir exclusivamente los tokens semánticos de `app/globals.css` (`bg-background`, `bg-surface`, `text-foreground`, `text-muted`, `text-subtle`, `bg-primary`, `text-success`, `text-warning`, `text-danger`, etc.).
2. **Única Fuente de Verdad (Primitivos `components/ui/`):** Todo componente base (44 módulos en `components/ui/`) debe importarse desde allí:
   - Acciones y controles: `Button`, `Pill`, `Badge`, `Chip`, `CapsuleToggle`, `Stepper`, `ActionMenu`, `ViewModeToggle`, `NumericKeypad`.
   - Formularios y entrada: `Field`, `Input`, `Select`, `Textarea` (en `components/ui/input.tsx`), `Combobox`, `ComboboxCreatable`, `InlineCalendar`, `CompactFieldRow`, `AttributeChipRow`, `HeroAmountDisplay`, `EntityMultiSelect`, `ProfileMultiSelect`, `ZoneMultiSelect`.
   - Contenedores y feedback: `Card`, `Modal` (prop `title` en inglés), `SheetDrawer`, `Popover`, `DataLedgerTable`, `EmptyState`, `StatusBanner`, `Skeleton`, `Spinner`, `ToastContainer`, `SyncConflictToast`, `ReasonConfirmModal`, `PageHeader`, `ResponsiveContainer`.
   Queda prohibido crear botones, badges, toggles o modales ad-hoc dentro de las vistas.
3. **Preservación de Contratos e Imports:** Prohibido alterar nombres de props de datos, hooks de fetching (`lib/hooks/*`), esquemas de dominio (`lib/domain/*`) o importar `@/data/mocks` desde módulos productivos (`app/`, `components/`, `lib/domain/*`, `lib/data/supabase/*`, `lib/sync/*` — bloqueado por `eslint.config.mjs`).
4. **Estándares de Rendimiento:** Modales pesados y vistas secundarias deben usar carga diferida (`next/dynamic`). Los componentes visuales deben mantenerse desacoplados de la lógica de estado global.
5. **Tipografía, Composición y Ergonomía:**
   - Piso tipográfico operativo `>= 12px` (`text-xs` mínimo; prohibido `font-black`, `font-light`, `font-extralight`, `font-thin`).
   - Doctrina No-Monolítica: no apilar más de 3 campos verticales tradicionales; usar `HeroAmountDisplay` + `AttributeChipRow` + `CompactFieldRow` + `SheetDrawer`.
   - Targets táctiles `>= 44×44px` en controles móviles y transiciones rápidas (`150ms–200ms`).
