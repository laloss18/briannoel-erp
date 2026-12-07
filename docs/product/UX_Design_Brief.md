---
title: UX/UI Design Brief
status: Active
framework: Next.js 16.4.6
---

# UX/UI Design Brief — Ergonomía y Flujos de Interacción

> **Alcance:** Flujos de interacción en ruta, arquitectura de navegación, breakpoints y estados de interfaz.
> Para **paleta, tokens CSS, tipografía, radios, sombras y catálogo de primitivos `components/ui/`**, consultar la fuente única visual en [`DESIGN.md`](../../DESIGN.md).

## 1. Principios de Diseño

| Principio | Definición |
|-----------|------------|
| **Mobile-first** | Todo se diseña primero para pantalla ≤ 375px; escala hacia tablet y desktop. |
| **Minimalista** | Solo lo necesario en pantalla: una tarea principal por vista, jerarquía visual clara, cero elementos decorativos. |
| **Orientado al cliente** | El flujo se organiza alrededor de la tarea del vendedor/cobrador (capturar, vender, cobrar), no de la estructura de la base de datos. |
| **Para no expertos** | Lenguaje llano (sin jerga técnica), botones grandes y evidentes, confirmaciones claras. |
| **Offline-first visible** | El usuario siempre sabe si está online u offline (`OfflineBadge` persistente en header). |
| **Accesibilidad** | Contraste WCAG AA/AAA bajo luz solar, targets táctiles ≥ 44×44px, soporte lector de pantalla. |
| **Consistencia** | Mismos patrones y primitivos (`components/ui/`) en todos los roles. |
| **Simplicidad operativa** | Campos mínimos necesarios; acciones críticas en ≤ 3 taps desde el home. |

### 1.1 Reglas para usuarios no expertos
- **Un objetivo por pantalla.** Formularios compactos con foco en el dato principal.
- **Lenguaje del negocio:** "Cobrar", "Vender", "Registrar cliente" — nunca términos técnicos ni siglas bancarias externas.
- **Prevención de errores:** validación en tiempo real con mensajes en español claro.
- **Confirmaciones imposibles de malinterpretar:** iconos + texto en acciones críticas.
- **Recuperación sencilla:** acciones destructivas piden motivo/confirmación explícita (`ReasonConfirmModal`).

---

## 2. Arquitectura de Navegación y Componentes de Shell

### 2.1 Header Global (`components/app/header.tsx`)
- En móvil (`< 1024px` / `< lg`): botón hamburguesa (`MobileDrawerNav`), título contextual / botón "Volver" en rutas internas, conmutador de moneda referencial (`$ USD` / `€ EUR` vía `CapsuleToggle`), `OfflineBadge` y avatar/acceso rápido.
- En escritorio (`>= 1024px` / `lg:`): el logo y navegación viven en `SideNav` (sin duplicar en header).

### 2.2 Navegación (`components/app/side-nav.tsx`, `mobile-drawer-nav.tsx`, `floating-action-button.tsx`)
- **Móvil / Menú deslizable:** `MobileDrawerNav` + botón de acción flotante contextual (`FloatingActionButton` / Speed Dial en esquina inferior derecha) para la acción primaria de cada ruta, sincronizado con `SideNav` en breakpoint `lg:` (`>= 1024px`).
- **Escritorio (`>= 1024px`):** Barra lateral fija (`SideNav`) con las secciones operativas y administrativas.

| Sección | Ruta | Roles visibles en menú actual (`lib/utils/navigation.ts`) |
|---|---|---|
| Inicio | `/` | Todos (`promotor`, `supervisor`, `cobrador`, `almacen`, `admin`, `owner`) |
| Clientes | `/clientes` | `promotor`, `supervisor`, `cobrador`, `admin`, `owner` |
| Pedidos | `/pedidos` | `promotor`, `supervisor`, `cobrador`, `admin`, `owner` (filtrado por rol) |
| Cobros | `/cobros` | `supervisor`, `cobrador`, `admin`, `owner` |
| Stock y Arqueos | `/stock` | `supervisor`, `almacen`, `admin`, `owner` |
| KPIs | `/kpis` | `promotor` (solo actividad), `supervisor`, `cobrador`, `admin`, `owner` |
| Flujo de Efectivo | `/flujo-efectivo` | `supervisor`, `admin`, `owner` |
| Nóminas | `/nominas` | `promotor`, `supervisor`, `cobrador`, `almacen`, `admin`, `owner` (autoservicio / administración) |
| Productos / Zonas / Usuarios / Ajustes / Perfil | `/productos`, `/zonas`, `/usuarios`, `/ajustes`, `/perfil` | Según rol (rutas planas con redirects legacy en `/mas/*`) |

---

## 3. Tarjetas, Formularios Fintech y Estados

### 3.1 Tarjeta de Pedido y Cliente
- **Pedido (`OrderCard`):** Muestra código, estado del pedido, cliente, cantidad + monto (enmascarado para `promotor`), fecha límite de crédito, `deuda_estado` y acciones contextuales.
- **Cliente (`CustomerCard`):** Muestra nombre completo en cabecera de 2 líneas, zona/ubicación, límite de crédito, score crediticio, estado (`activo`/`inactivo`) y deuda/pedidos.

### 3.2 Patrón Fintech PWA Compacto (Formularios de Entrada)
Reemplaza los formularios verticales monolíticos en `/cobros`, `/pedidos/nuevo`, `/clientes/nuevo` y `/flujo-efectivo`:
1. **Hero Amount Central (`HeroAmountDisplay`):** El importe o cantidad domina la parte superior con conmutador en cápsula (`CapsuleToggle`).
2. **Pastillas Flotantes (`Pill`):** Cuentas, clientes o tipos de movimiento en cápsulas que abren selectores en `SheetDrawer` o `Popover`.
3. **Fila Horizontal de Atributos (`AttributeChipRow`):** Metadatos (`Fecha`, `Categoría`, `Zona`, `Método`, `Banco`) en carrusel horizontal `.scroll-fade-x`.
4. **Filas Clave-Valor Horizontales (`CompactFieldRow`):** Pares etiqueta-control en una fila compacta.
5. **Teclado Táctil Integrado (`NumericKeypad`):** Teclado de 4 columnas en la zona del pulgar con confirmación directa en verde (`--color-confirm`).

### 3.3 Captación de Cliente (`/clientes/nuevo`)
- Fotos opcionales (fachada, documento, cliente) nunca bloqueantes.
- Teléfono venezolano en formato nacional de 11 dígitos iniciando en `0` (`0412...`, `0212...`).
- Ubicación GPS automática o ingreso/ajuste manual; consentimiento PII y botón guardar fijo.

### 3.4 Indicador Offline (`components/app/offline-badge.tsx`)
- Usa iconos de Lucide React y etiquetas limpias (`En línea`, `Sin conexión`, `Pendientes`) sin emojis decorativos.
- Nunca cierra la sesión del usuario por estar offline (ADR-05).

### 3.5 Estados Vacíos y de Carga
- Toda vista vacía usa `<EmptyState>` con mensaje en español claro y CTA accionable siguiente.
- Carga mediante `<Skeleton>` / `<CardGridSkeleton>` y `<Spinner>` con actualizaciones optimistas en el provider local.

### 3.6 Panel de KPIs (`/kpis`)
- Jerarquía en tres niveles: resumen ejecutivo, cohorte/responsables y alertas accionables.
- Toggle **Sin recargos / Con recargos** (sin recargos por defecto) y filtro temporal global único.
- Antigüedad de deuda con semáforo (`0–15d`, `16–30d`, `31–60d`, `+60d`).
- **Promotor:** sin montos ni cobranza monetaria; solo métricas de actividad.

---

## 4. Flujos de Interacción Críticos

1. **Captación de Cliente (`Promotor`/`Supervisor`):** `＋ Nuevo` → fotos opcionales → datos básicos + teléfono nacional → ubicación GPS/manual → guardar.
2. **Evaluación y Entrega (`Supervisor`/`Admin`/`Owner`):** Lista de pedidos `captado` → evaluar crédito/stock → aprobar (`evaluado`) o rechazar (`cancelado`) → confirmar entrega (`entregado`, atribuyendo supervisor de entrega y descontando stock de vehículo).
3. **Cobro (`Supervisor`/`Cobrador`/`Admin`/`Owner`):** Lista de cartera → modal/sheet de cobro → importe en `NumericKeypad` + método + descuento manual USD (si aplica) → atribución `Cobrado por` → confirmación inmediata y recibo compartible.
4. **Hoja de Ruta / Cartera PDF (`/cobros`):** Generación de reporte imprimible (`@media print`) con agrupación por cliente y saldo pendiente.
5. **Flujo de Efectivo (`/flujo-efectivo`) y Nóminas (`/nominas`):** Registro compacto de ingresos/egresos/transferencias multi-caja, CxP a proveedores y cálculo de nóminas híbridas.

---

## 5. Breakpoints Responsivos

| Breakpoint | Layout |
|---|---|
| `< 768px` (Móvil) | 1 columna, tarjetas compactas, `MobileDrawerNav` + `FloatingActionButton` |
| `768px – 1023px` (Tablet) | Grid adaptable de tarjetas; `SideNav` aún oculto (`lg:flex`) |
| `>= 1024px` (`lg:` Desktop) | `SideNav` lateral fijo + conmutador a tabla financiera `<DataLedgerTable>` |
