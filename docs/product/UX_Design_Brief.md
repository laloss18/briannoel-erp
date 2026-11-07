---
title: UX/UI Design Brief
status: Draft
framework: Next.js 16.3
---

# UX/UI Design Brief

## 1. Principios de Diseño

| Principio | Definición |
|-----------|------------|
| **Mobile-first** | Todo se diseña primero para pantalla ≤ 375px; escala hacia desktop |
| **Minimalista** | Solo lo necesario en pantalla: una tarea principal por vista, mucho espacio en blanco, jerarquía visual clara, cero elementos decorativos |
| **Orientado al cliente** | El flujo se organiza alrededor de la tarea del vendedor/cobrador (capturar, vender, cobrar), no de la estructura de la base de datos |
| **Para no expertos** | Interfaz comprensible sin conocimiento técnico: lenguaje llano (sin jerga), botones grandes y evidentes, sin gestos ocultos, confirmaciones claras |
| **Offline-first visible** | El usuario siempre sabe si está online u offline (badge persistente en header) |
| **Accesibilidad** | Contraste WCAG AA, targets táctiles ≥ 44×44px, soporte lector de pantalla |
| **Consistencia** | Mismos patrones para acciones similares en todos los roles |
| **Simplicidad operativa** | Campos mínimos necesarios; acciones críticas en ≤ 3 taps desde el home |

### 1.1 Reglas para usuarios no expertos
- **Un objetivo por pantalla.** Formularios divididos en pasos cortos con indicador de progreso.
- **Lenguaje del negocio:** "Cobrar", "Vender", "Registrar cliente" — nunca términos técnicos.
- **Prevención de errores:** validación en el momento con mensajes claros ("Falta la foto de la fachada" → "La ubicación es necesaria"), no avisos técnicos.
- **Confirmaciones imposibles de malinterpretar:** iconos + texto (nunca icono solo en acciones críticas).
- **Recuperación sencilla:** toda acción destructiva pide confirmación y ofrece deshacer cuando sea posible.
- **Aprendizaje sin manuales:** textos de ayuda cortos y ejemplos; tutorial de primer uso opcional.

## 2. Paleta de Colores

| Token | Uso | Valor |
|-------|-----|-------|
| `background` | Fondo de la app | `#f4f6fb` |
| `surface` | Tarjetas, formularios y hojas | `#ffffff` |
| `surface-muted` | Campos, chips y zonas suaves | `#eef2f8` |
| `foreground` | Texto principal | `#0f172a` |
| `muted` / `subtle` | Texto secundario y notas | `#5b6b82` / `#8a97a8` |
| `primary` | Acciones principales y CTA | `#2563eb` |
| `primary-soft` | Fondos de selección y énfasis | `#e8f0ff` |
| `success` | Pago confirmado, pedido entregado | `#0f7a3d` |
| `warning` | Deuda por vencer, stock bajo | `#8a5306` |
| `danger` | Deuda vencida, error, cancelación | `#b91c1c` |
| `offline` | Indicador sin conexión | `#475569` |

> Paleta reducida y de alto contraste (texto sobre color ≥ AA): cada estado tiene **un** color inequívoco. Sin degradados.
>
> **Profundidad sin bordes:** las superficies se separan con fondos suaves y sombras (`shadow-soft`, `shadow-card`, `shadow-float`), no con delineados. Los separadores solo se usan cuando aportan estructura (listas de datos).
>
> **Radios:** tarjetas `22px`, botones e inputs `14px`, navegación flotante `22px`.

## 3. Tipografía

| Nivel | Uso | Tamaño |
|-------|-----|--------|
| H1 | Títulos de pantalla | 26px bold, tracking −0.03em |
| H2 | Subtítulos de sección | 18px semibold |
| Body | Texto de contenido | 16px regular |
| Caption | Labels, timestamps | 14px regular |
| Small | Notas al pie, badges | 12px medium |

## 4. Componentes Clave

### 4.1 Header Global
- En móvil: logo/nombre app a la izquierda; en desktop el logo vive en la sidebar (sin duplicar)
- Botón "Volver" en pantallas internas
- Badge de estado de conexión (online/offline) a la derecha
- Avatar del usuario (acceso a perfil)

### 4.2 Navigation (Mobile Drawer + Contextual FAB / Desktop Sidebar)
- **Móvil (`< 768px`):** Menú lateral deslizable (`MobileDrawerNav`) invocado desde el botón hamburguesa superior izquierdo + botón de acción flotante contextual (`FloatingActionButton` / Speed Dial en esquina inferior derecha) para la acción primaria de cada ruta. Se eliminó la barra inferior (`BottomNav`) para maximizar el área vertical útil en campo.
- **Desktop (`>= 768px`):** Barra lateral fija (`Sidebar`) con todas las secciones operativas y administrativas.

| Sección | Icono | Roles que la ven |
|---------|-------|------------------|
| Home | 🏠 | Todos |
| Clientes | 👤 | Promotor, Supervisor, Cobrador, Admin, Owner |
| Pedidos | 📦 | Promotor (solo los suyos), Supervisor, Cobrador, Admin, Owner |
| Cobros | 💰 | Supervisor, Cobrador, Admin, Owner |
| Stock | 🚚 | Supervisor, Admin, Owner |
| KPIs | 📊 | Supervisor, Cobrador, Admin, Owner |
| Flujo de Efectivo | 🏦 | Supervisor, Admin, Owner |
| Nóminas | 💵 | Supervisor, Admin, Owner |
| Más / Ajustes | ⚙️ | Todos (perfil, **Ajustes**, Zonas, Productos, cerrar sesión) |

> **Promotor:** no ve tabs de Cobros ni KPIs. En Pedidos solo ve/registra los suyos. Ve el **estado de deuda sin montos** en sus pedidos. Su asistencia (US-5.3) se muestra en Más → Mi perfil.
> **Agenda/Visitas:** funcionalidad de fase 2 (PRD-09); se integrará desde Home y Más. Para el cobrador será el punto de entrada principal del día.
> **Ajustes** (Más → Ajustes): cada usuario edita su perfil (nombre, teléfono, correo) **sin cambiar su rol**; **admin/owner** pueden además **crear usuarios** (rol asignado por la empresa).

### 4.3 Tarjeta de Pedido
```
┌─────────────────────────────┐
│ #PED-0042    [ENTREGADO]    │  ← Estado con color
│ Cliente: Juan Pérez         │
│ 3 unidades · $45.00         │  ← Cantidad variable + monto (USD referencial)
│ Vence: 15/10/2026           │  ← Fecha crédito
│ Deuda: [PAGANDO]            │  ← Estado deuda con color
│                              │
│ [Ver detalle]  [Cobrar]     │  ← Acciones contextuales
└─────────────────────────────┘
```
> Para el **promotor** la tarjeta muestra el estado de deuda pero **sin montos** ni historial de cobros.

### 4.4 Tarjeta de Cliente
```
┌─────────────────────────────┐
│ [Foto]  Juan Pérez          │
│         📍 Caracas, Zona A  │
│         Límite: $50.00      │
│         Score: ⭐⭐⭐⭐       │
│         [ACTIVO]            │
│                              │
│ Pedidos: 12  |  Deuda: $8.50│
│ [Ver historial]              │
└─────────────────────────────┘
```
> Sin deuda ni pedidos previos, la tarjeta muestra "Cliente nuevo" y un único botón "Capturar" — nunca datos vacíos que confundan.

### 4.5 Formulario de Captación (Promotor)
- **Fotos opcionales** (cámara o galería, se pueden omitir): fachada, doc ID frontal, cliente
- Nombre, teléfono, dirección
- **Ubicación obligatoria**: GPS automático; si falla, el usuario la ingresa/ajusta **manualmente**
- Consentimiento de datos (PII)
- Botón "Guardar" fijo en parte inferior (sticky)
- Validación clara y en español llano; nunca bloquea por fotos faltantes

### 4.6 Modal de Cobro
- Monto con teclado numérico grande
- Selector de método (chips): Efectivo Bs, Efectivo USD, Zelle, Binance, Pago Móvil, Transferencia
- **Descuento por pago en USD: acción manual** — botón explícito "Aplicar descuento" (no automático), con el monto resultante visible
- Muestra la equivalencia en USD y el saldo restante
- Botón confirmar con feedback visual inmediato

### 4.7 Indicador Offline
- Badge persistente en header: "📴 Sin conexión — Los cambios se guardarán localmente"
- Al reconectar: "🔄 Sincronizando..." → "✅ Sincronizado"
- Badge junto a registros no sincronizados: "⏳ Pendiente"
- Nunca se cierra la sesión del usuario por estar offline (ADR-05)

### 4.8 Estados Vacíos
- "No hay pedidos hoy" con ilustración
- "No hay clientes capturados aún" con CTA "Capturar cliente"
- "Sin cobros pendientes" con check verde
- Toda vista vacía ofrece la acción siguiente (nunca una pantalla en blanco)

### 4.9 Estados de Carga
- Skeleton screens para listas
- Spinner para acciones puntuales (guardar, sincronizar)
- Optimistic UI: muestra el cambio inmediatamente, revierte si falla

### 4.10 Panel de KPIs y recaudación por cohorte
- Jerarquía en tres niveles: **resumen** (ventas, cobranza efectiva, cartera vencida, salud de clientes), **cohorte y responsables**, y **acciones recomendadas** con enlaces directos.
- **BPP** se presenta como **Índice de Recaudación por Cohorte (%)**, no como monto promedio. **Ticket promedio** y **tasa de cobro a tiempo** son tarjetas separadas. Ayuda **ⓘ** en cada KPI con la fórmula exacta (ADR-31).
- Toggle **“Sin recargos / Con recargos”**: base es el valor por defecto; el modo elegido debe verse junto al KPI y aplicarse al desglose y a la tabla.
- Un único filtro temporal global (Hoy, 7 días, 30 días, Mes, personalizado) alimenta resumen, cohorte y antigüedad. La cohorte usa `fecha_entrega` y el corte se deriva del rango; si el corte es futuro se marca **parcial**.
- **Cobranza por responsable** (cobrador/supervisor): `Pedidos · Facturado · Cobrado · Pendiente · % Cumplimiento`. “Sin asignar” se advierte y ofrece reasignación.
- **Antigüedad de deuda** con semáforo: 0–15 amarillo, 16–30 naranja, 31–60 rojo, más de 60 rojo oscuro.
- **Acciones recomendadas** enlazan a pedidos morosos, cobros por verificar, clientes en riesgo y deuda sin cobrador.
- Desglose separado de **recuperación posterior**, **% verificado**, **contado/crédito** y **devueltos**; no mezclar esos importes en el índice del corte.
- **Promotor:** sin índice, sin montos y sin evolución monetaria; solo métricas de actividad (clientes, pedidos, unidades, asistencia).
- En móvil, ocultar columnas secundarias antes que encoger la tabla; mantener legibles monto y %.

### 4.7 Patrón Fintech PWA Compacto (Formularios y Pantallas de Entrada)

Reemplaza los formularios verticales monolíticos por la interacción táctil moderna de aplicaciones móviles Fintech (Rial, Revolut):
1. **Hero Amount Central:** El importe o métrica rectora domina la parte superior con conmutador en cápsula (`[ Bs Bolívares | $ Dólares ]`).
2. **Pastillas Flotantes (Context Pills):** Cuentas, clientes o tipos de movimiento (`[ ⬇ Egreso ⌵ ]`) en cápsulas flotantes que abren Bottom Sheets táctiles.
3. **Fila Horizontal de Atributos (`AttributeChipRow`):** Metadatos (`[ 📅 Hoy ] [ 🏷 Categoría ] [ 📍 Zona ] [ 🏦 Banco ]`) en carrusel horizontal con icono. Al tocarlos, abren un **Bottom Sheet / Drawer táctil** con opciones $\ge 48$px.
4. **Tarjetas Clave-Valor Horizontales (`CompactFieldRow`):** Para textos descriptivos o pares de datos (ej. Tipo de Documento + Cédula) en una sola fila compacta.
5. **Teclado Táctil Integrado en Zona de Pulgar:** Para pantallas numéricas (cobros, gastos, cantidades de pedido, arqueos), teclado de 4 columnas en el tercio inferior con confirmación directa `[ ✓ ]` verde, evitando el levantamiento del teclado del navegador.

## 5. Flujos de Interacción Críticos

### 5.1 Captación de Cliente (Promotor)
1. Tap "＋ Capturar" → cámara (opcional) o formulario directo
2. Fotos opcionales (fachada → doc ID frontal → cliente), se pueden saltar
3. Formulario con autocompletado de dirección
4. Ubicación automática (GPS) o manual si falla
5. "Guardar" → confirmación con check animado

### 5.2 Evaluación y Entrega (Supervisor)
1. Lista de pedidos "captados" → tap para evaluar
2. Ficha del cliente con fotos e historial
3. Botones "Aprobar" / "Rechazar" (rechazo con motivo opcional, **sin foto**)
4. Si aprueba → confirma/reasigna supervisor → modal de entrega → registra stock → confirmación
5. En el modal de entrega, owner/admin eligen **“Supervisor que entregó”** (obligatorio); el supervisor se atribuye a sí mismo. El dato queda visible como “Entregado por” (ADR-32)

### 5.3 Cobro (Supervisor/Cobrador)
1. Lista de deudas de **su cartera** (pendiente/pagando/vencido) con filtro
2. Tap en deuda → modal de cobro
3. Importe + método → (si USD, opción de aplicar descuento) → confirmar
4. Owner/admin ven un selector obligatorio **“Cobrado por”** (cobradores/supervisores); los demás roles se atribuyen implícitamente. Se muestra “Cobrado por” en el historial; si el operador difiere, “Registró …” (ADR-32)
5. Si es pago total → animación de "Deuda saldada" 🎉
6. Si es parcial → actualiza saldo restante visible

### 5.4 Visita Multi-acción (Cobrador)
1. Agenda del día → tap en visita
2. Acciones disponibles según la visita: **Cobrar / Cambiar / Devolver** (combinables)
3. Cada acción añade un registro; confirmación única al finalizar la visita

## 6. Responsive Breakpoints

| Breakpoint | Layout |
|------------|--------|
| ≤ 375px | 1 columna, bottom tabs, full-width cards |
| 376-767px | 1 columna expandida, más padding, bottom tabs |
| ≥ 768px | **Sidebar lateral** (reemplaza el bottom tab bar); contenido en grid/multicolumna |

> **Navegación adaptativa:** en móvil se usa un **bottom tab bar flotante** en forma de píldora (se oculta en desktop); desde **768px** aparece una **sidebar lateral** fija con el logo, los mismos ítems por rol y la tarjeta de perfil. El contenido reserva espacio inferior para que la píldora nunca tape la última tarjeta.

## 7. Iconografía

- Usar Lucide Icons (consistente con shadcn/ui)
- Tamaño estándar: 20px inline, 24px en botones
- **Siempre acompañados de texto en acciones críticas** (nunca icono solo)

## 8. Notas de Implementación

- **Framework:** Next.js 16.3 (App Router)
- **UI Library:** Tailwind CSS v4 con tokens propios y componentes en `components/ui` (sin dependencia de shadcn/ui)
- **Iconos:** Lucide React
- **Animaciones:** CSS transitions ligeras (evitar librerías pesadas en móvil); respeta `prefers-reduced-motion`
- **Formularios:** componentes `Field`/`Input` controlados con validación en cliente y servidor
- **Offline:** `idb` para IndexedDB; badge de estado con React state
- **Accesibilidad:** ARIA labels en botones icon-only; focus visible; texto escalable

---
*Documento UX/UI para el ERP de Venta de Campo en Ruta — Versión 2.0 — Octubre 2026*
