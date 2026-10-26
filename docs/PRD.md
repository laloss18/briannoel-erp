---
title: PRD - ERP for Field Sales in Route
status: Draft
owner: Project Owner
---

# PRD — ERP de Venta de Campo en Ruta

## 1. Resumen Ejecutivo

**Producto:** Aplicación PWA (Progressive Web App) para la gestión integral de la venta de campo en ruta a crédito y/o al contado.

**Ubicación geográfica:** Venezuela (multi-moneda: VES + USD).

**Objetivo principal:** Centralizar la información y agilizar las operaciones de venta en ruta, garantizando funcionalidad 100% offline con sincronización automática al reconectar.

**Escenario de uso clave:** Vendedor en ruta registra pedidos y cobros sin conexión a internet; datos se sincronizan automáticamente al retomar conectividad.

---

## 2. Stakeholders

| Stakeholder | Tipo | Necesidad principal |
|-------------|------|---------------------|
| **Dueño del Proyecto** | Interno | Acceso completo a todos los datos, KPIs y configuraciones |
| **Administrador** | Interno | Gestionar supervisores/cobradores, generar reportes, pagar nóminas |
| **Supervisor** | Interno | Gestión de cobros/ruta, evaluación de clientes, tracking de stock |
| **Cobrador** | Interno | Gestión de cobros de clientes asignados, devoluciones |
| **Promotor** | Interno | Captura de nuevos clientes (no gestión de cobros) |

---

## 3. Alcance del Producto

### 3.1 Alcance Incluido

> **MVP = Fase 1.** La columna "Fase" indica en qué fase se entrega cada funcionalidad. Ver §10 para el cronograma.

| ID | Funcionalidad | Descripción | Fase |
|----|---------------|-------------|------|
| PRD-01 | Captación de clientes | Registro con fotos **opcionales** (fachada, doc ID frontal, cliente) y datos geolocalizados | 1 |
| PRD-02 | Gestión de pedidos | Pedido = **venta** con **cantidad variable** (único producto: "Galletas Trigo de Oro 90g"), estados de entrega y pago | 1 |
| PRD-03 | Evaluación de clientes | Supervisor aprueba o **rechaza** el pedido tras evaluación presencial | 1 |
| PRD-04 | Entrega de mercadería | Registro de entrega y devoluciones (supervisor/cobrador) | 1 |
| PRD-05 | Gestión de cobros | Pagos en efectivo (VES/USD), Zelle, Binance, Pago Móvil, Transferencia (registro manual; edición solo dueño/admin auditada; anti-duplicados) | 1 |
| PRD-06 | Tracking de stock | Stock registrado y llevado por el supervisor en su vehículo | 1 |
| PRD-07 | Sincronización offline | Funcionamiento 100% offline (tolerante a cortes de horas); auto-sync al reconectar; "último cambio guardado" | 1 |
| PRD-08 | Multi-moneda | **USD como moneda referencial**; tasas BCV; descuento por pago en USD aplicado **manualmente** al pedido; **IVA** configurable por pedido; **recargo por mora** 16% único a los 15 días vencido; **precio unitario** por tipo de venta (`credito`/`contado`); contado impago convierte a crédito | 1 |
| PRD-09 | Visitas programadas | Registro de visitas futuras con recordatorio | 2 |
| PRD-10 | KPIs en tiempo real | Métricas financieras por rol, actualizadas al escribir (Realtime) | 1 (básicos) / 2 (avanzados) |
| PRD-11 | Control de acceso | Promotores ven solo clientes capturados; cobradores solo su cartera asignada; permisos por rol | 1 |
| PRD-12 | Configuración centralizada | Parámetros configurables por el dueño: precios por tipo de venta, IVA, recargo por mora, % de descuento USD, límite de crédito, plazo de crédito por defecto | 1 |
| PRD-13 | Recompensas / Tabuladores | Puntos y estímulos por unidades vendidas, asistencia, pedidos viejos y volumen cobrado | 2 |
| PRD-14 | Nóminas | Generación y pago de nóminas por período (admin) | 2 |

### 3.2 Alcance Excluido (Post-MVP)

| ID | Funcionalidad | Razón |
|----|---------------|-------|
| PRD-X01 | Facturación electrónica (SENIAT) | No disponible en MVP |
| PRD-X02 | API de pagos | Se registra manualmente |
| PRD-X03 | Integración WhatsApp API | Envío de facturas por share sheet del dispositivo |
| PRD-X04 | Inventario global | Solo tracking de ruta en MVP |
| PRD-X05 | Reportes avanzados | KPIs financieros básicos en MVP |
| PRD-X06 | Exportación de rutas | Exportar listado de paradas (con pluscode/geolocalización) para uso con apps externas como Optiroute. Planificado para Fase 2 |

---

## 4. Roles y Permisos

### 4.1 Dueño del Proyecto
- **Permisos:** Todo acceso total
- **Responsabilidades:** Configuración de precios, tasas, comisiones; KPIs financieros; creación de roles

### 4.2 Administrador
- **Permisos:** CRUD de usuarios/promotores; reportes financieros; nóminas; KPIs
- **Responsabilidades:** Contratación y pago de nóminas; supervisión operativa

### 4.3 Supervisor
- **Permisos:** Captura clientes, evalúa/entrega pedidos (confirma o reasigna el supervisor del pedido al evaluar), gestiona cobros (plazo por defecto 15 días, flexible), conciliación de ruta, tracking de stock, devoluciones, asignación de clientes a cobradores
- **Responsabilidades:** Gestión de cobros de pedidos entregados; supervisión de stock; seguimiento de personal

### 4.4 Cobrador
- **Permisos:** Gestión de cobros de **su cartera vencida asignada** (pedidos con `cobrador_asignado_id` = él y `deuda_estado = vencido`), entrega de mercadería, devoluciones, cierre de pedidos
- **Responsabilidades:** Cobranza de deudas **vencidas** asignadas al pedido; entrega de mercancía; cierre de pedidos completamente pagados
- **Restricciones:** Solo ve pedidos/clientes con deuda vencida asignada a él; no ve KPIs financieros globales ni montos fuera de su cartera

### 4.5 Promotor
- **Permisos:** Captura de clientes (datos + **fotos opcionales**); registro de pedidos para sus propios clientes (US-2.1, estado inicial `captado`); **sugiere** el supervisor al captar
- **Responsabilidades:** Registro de clientes potenciales y de pedidos capturados en ruta
- **Restricciones:** No ve montos ni historial de cobros, KPIs ni clientes ajenos; sí ve el **estado de deuda** (sin montos) de sus propios pedidos; sus pedidos se evalúan/entregan/cobran con supervisor o cobrador

---

## 5. Historias de Usuario (Epics)

### Epic 1: Gestión de Clientes
| ID | Historia | Prioridad |
|----|----------|-----------|
| US-1.1 | Como promotor, quiero registrar un nuevo cliente con fotos y geolocalización | Alta |
| US-1.2 | Como supervisor, quiero actualizar datos de cliente (límite crédito, zona, cobrador) | Media |
| US-1.3 | Como usuario, quiero ver el historial de pedidos y pagos de un cliente | Alta |
| US-1.4 | Como usuario, quiero ver el score crediticio del cliente (calculado automáticamente por su comportamiento) | Alta |

### Epic 2: Gestión de Pedidos
| ID | Historia | Prioridad |
|----|----------|-----------|
| US-2.1 | Como promotor, quiero registrar un pedido para un cliente (único producto) | Alta |
| US-2.2 | Como supervisor, quiero evaluar y aprobar/rechazar un pedido | Alta |
| US-2.3 | Como supervisor/cobrador, quiero registrar la entrega y/o devolución | Alta |
| US-2.4 | Como supervisor/cobrador, quiero registrar el cierre de deuda tras cobro total | Alta |
| US-2.5 | Como cobrador, quiero cobrar deudas vencidas de clientes asignados | Alta |

### Epic 3: Gestión de Cobros
| ID | Historia | Prioridad |
|----|----------|-----------|
| US-3.1 | Como supervisor/cobrador, quiero registrar pagos parciales o totales (múltiples métodos) | Alta |
| US-3.2 | Como administrador, quiero ver el reporte de cobros por período | Alta |
| US-3.3 | Como usuario, quiero aplicar un descuento al pedido por pago en USD | Media |
| US-3.4 | Como cobrador, quiero programar visitas de cobro | Media |

### Epic 4: Offline-First
| ID | Historia | Prioridad |
|----|----------|-----------|
| US-4.1 | Como usuario offline, quiero registrar operaciones sin conexión | Alta |
| US-4.2 | Como usuario, quiero que mis cambios se sincronicen automáticamente al reconectar | Alta |
| US-4.3 | Como dueño, quiero que siempre se guarde el último cambio (no sobreescriba datos críticos) | Alta |

### Epic 5: KPIs y Reportes
| ID | Historia | Prioridad |
|----|----------|-----------|
| US-5.1 | Como dueño, quiero ver KPIs financieros en tiempo real (ventas, cobranza, cartera) | Alta |
| US-5.2 | Como supervisor, quiero ver mi cumplimiento de cobros vs objetivo | Media |
| US-5.3 | Como promotor, quiero ver mi historial de asistencia | Media |

### Epic 6: Recompensas y Tabuladores
| ID | Historia | Prioridad |
|----|----------|-----------|
| US-6.1 | Como dueño, quiero configurar tabuladores (condiciones y puntos por desempeño) | Media |
| US-6.2 | Como supervisor/admin, quiero ver el historial de recompensas de un usuario | Media |

---

## 6. Flujo de Pedido Completo

```
1.  [Promotor]    Captación del cliente → Datos + fotos opcionales (fachada, doc ID frontal, cliente) + ubicación (GPS o ingreso manual)
2.  [Promotor]    Registro de pedido (venta) → Único producto "Galletas Trigo de Oro 90g" con cantidad variable; sugiere supervisor responsable
3.  [Supervisor]  Evaluación del pedido → Aprueba (`evaluado`) o rechaza (`rechazado`); confirma o reasigna supervisor
4.  [Supervisor]  Entrega de mercadería → Estado pasa a `entregado` (o `cancelado` por motivos administrativos/empresariales)
5.  [Supervisor]  Registro de pago parcial o total → Múltiples métodos (Efectivo/Móvil/Binance/etc)
6.  [Supervisor]  Cierre de deuda → Marca como pagado al completar total
7.  [Cobrador]    Cobro de deuda vencida → Programa visita a cliente con estado "vencido"
8.  [Cobrador]    Devolución de mercadería → Ajusta stock y deuda (solo ajuste contable interno)
9.  [Cobrador]    Cierre de pedido → Finaliza proceso al recibir pago total
```

### 6.1 Estados de Pedido
> `estado` describe el ciclo del pedido. `rechazado` y `cancelado` son terminales pero de origen distinto: `rechazado` = motivo del **cliente**; `cancelado` = decisión **administrativa/empresarial**.

| Estado | Descripción | Responsable |
|--------|-------------|-------------|
| `captado` | Registrado por promotor | Promotor |
| `evaluado` | Aprobado por supervisor | Supervisor |
| `rechazado` | Rechazado por motivo del cliente (terminal) | Supervisor |
| `entregado` | Mercadería entregada al cliente | Supervisor/Cobrador |
| `cancelado` | Cancelado por decisión administrativa/empresarial (terminal) | Supervisor/Admin |
| `pagado_parcial` | Pago parcial registrado | Supervisor/Cobrador |
| `pagado_total` | Deuda saldada completamente | Cobrador/Admin |
| `devuelto` | Mercadería devuelta en su totalidad (daño/rechazo) | Supervisor/Cobrador |

> Una devolución **parcial** no cambia `estado`; solo genera el registro en `devoluciones` y el ajuste de stock/deuda. `devuelto` aplica únicamente cuando se devuelve la totalidad.

### 6.2 Estados de Deuda
| Estado | Descripción | Responsable |
|--------|-------------|-------------|
| `pendiente` | Deuda creada (pedido entregado), dentro del plazo | Supervisor/Cobrador |
| `pagando` | Pagos parciales recibidos, aún adeuda | Supervisor/Cobrador |
| `vencido` | Superado el plazo de crédito, aún no pagado | Cobrador |
| `pagado` | Deuda completamente saldada | Cobrador/Admin |

> **Plazo de crédito:** por defecto 15 días desde la entrega, pero **flexible**: el supervisor/admin puede ajustarlo por cliente o pedido. La deuda pasa a `vencido` al superar `fecha_vencimiento`.

---

## 7. Funcionalidades Específicas

### 7.1 Multi-moneda (VES/USD) — USD como moneda referencial
- **USD es la moneda referencial**: precios y saldos se almacenan en USD.
- La tasa de cambio (fuente oficial BCV u otras APIs, o **manual**) se usa para mostrar en VES (actualizable diariamente; histórico en `tasas_cambio`); en la UI se etiqueta sin sigla "BCV" (ADR-27).
- Cada cobro guarda su moneda original, el monto, la `tasa_aplicada` y el equivalente normalizado en USD (`monto_usd`).
- **Desglose del pedido (server-authority, ADR-26):** `subtotal_usd = precio_unitario_usd × cantidad` (el precio **ya incluye** IVA); `base_gravada = max(0, subtotal_usd − descuento_usd)`; `iva_usd = base_gravada × iva_pct / (100 + iva_pct)` (parte contenida, desglose); `monto_total_usd = base_gravada + recargo_mora_usd`.
- **Fórmula de saldo:** `saldo_usd = max(0, monto_total_usd − SUM(cobros.monto_usd))`.
- El descuento por pago en USD efectivo es **manual** (lo aplica el usuario); se registra en `pedidos.descuento_usd` (USD), reduce el total (el IVA ya está en el precio; ADR-26) y el % es configurable por el dueño (`descuento_usd_pct`).
- **IVA:** tasa global configurable (`configuracion.iva_pct`, default 16%) y editable/exonerable **por pedido** (`pedidos.iva_pct`). El precio unitario **ya incluye** el IVA (ADR-26).
- **Recargo por mora:** **16% único** al cumplir **15 días vencido** con saldo (job `pg_cron`), sobre el **total de la factura sin recargo** (no sobre el saldo) → `pedidos.recargo_mora_usd`. Con crédito de 15 días ocurre a los 30 días desde la entrega y no se repite.
- **Precio unitario:** según el **tipo de venta** (`credito`/`contado`) desde la config global, **editable por pedido**.
- **Contado:** ventana de **3 días** para pago completo. Si al vencer esa ventana conserva saldo, se convierte a crédito con vencimiento a **15 días desde la entrega**, conservando `tipo_venta_original = 'contado'` y `convertido_a_credito_at` (ADR-30).
- Histórico de tasas por transacción (obligatorio).

### 7.1.1 Plazo de Crédito
- Plazo por defecto: **15 días** desde la entrega
- **Flexible/configurable**: el supervisor o admin puede ajustar el plazo por cliente o pedido
- Al superar el `fecha_vencimiento`, la deuda pasa a estado `vencido`
- El **recargo por mora** (16% default) se aplica **una sola vez al cumplir 15 días vencido**, sobre el total de la factura sin recargo, no sobre el saldo
- **Contado:** 3 días para pagar completo; si no, convierte a crédito con vencimiento a 15 días desde la entrega (ADR-30)

### 7.2 Stock de Vehículo
- El supervisor es el **dueño del stock** de su vehículo (carga, descargas y transferencias entre vehículos).
- Las **entregas y devoluciones** registradas por supervisor o cobrador **descuentan/reintegran** stock del vehículo (movimiento `entrega`/`devolucion`), aplicado en el servidor.
- Tracking del stock físico; actualización tras cada movimiento.

### 7.3 Métodos de Pago (registro manual)
| Método | Tipo |
|--------|------|
| Efectivo (Bs) | En mano |
| Efectivo (USD) | En mano |
| Zelle | Transferencia |
| Binance | Criptomoneda |
| Pago Móvil | Banco móvil |
| Transferencia | Bancaria |

### 7.4 Visitas Programadas
- Una misma visita puede incluir **cobro, cambio y/o devolución** (acciones combinables).
- Recordatorio en sistema (in-app); notificaciones push en Fase 2.
- Exportación para apps externas (Optiroute) en Fase 2.

### 7.5 Fotos del Cliente (opcionales)
Las fotos son **opcionales** para registrar un cliente; la venta se enlaza al cliente ya guardado.
- Fachada del establecimiento
- Foto del cliente
- Documento de identidad (solo **frontal**)

### 7.6 Actividad del Cliente
- Un cliente se marca `activo=false` tras **7 días sin pedidos** (job `pg_cron`).
- Los clientes inactivos no aparecen en la ruta por defecto.
- Un cliente con deuda pendiente permanece visible para cobranza aunque esté inactivo.

### 7.7 Geolocalización
- La **ubicación es obligatoria**, pero no el GPS: si el fix falla, el usuario la ingresa/ajusta manualmente.
- Se registra la fuente en `ubicacion_fuente` ∈ {`gps`, `manual`}.

---

## 8. Requisitos No Funcionales

| ID | Requisito | Prioridad |
|----|-----------|-----------|
| RNF-01 | PWA responsive mobile-first (≤ 375px) | Alta |
| RNF-02 | Funcionamiento 100% offline ≥ 24h | Alta |
| RNF-03 | Sincronización automática al reconectar | Alta |
| RNF-04 | "Último cambio guardado" (conflictos resueltos priorizando última modificación) | Alta |
| RNF-05 | KPIs actualizados en tiempo real | Alta |
| RNF-06 | Autenticación JWT con refresh tokens | Alta |
| RNF-07 | Cifrado en reposo de datos sensibles (Supabase) + acceso a fotos por URL firmada; sin cifrado en el cliente | Alta |
| RNF-08 | Service workers para cache estratégico | Alta |
| RNF-09 | Performance: < 3s carga inicial, < 500ms operaciones críticas offline | Media |
| RNF-10 | Capacitación simplificada (UX intuitiva) | Media |

---

## 9. Métricas de Éxito (KPIs)

### 9.1 KPIs Exclusivos del Dueño
- **Cobranza efectiva** (% de deuda vencida recuperada/mes)
- **Ingresos por período** (acumulado VES/USD)
- **Cartera vencida** (monto adeudado > plazo), agrupada por **zona** o **estado geográfico** (toggle)
- **Eficiencia de ruta**: cobro efectivo sobre la cartera disponible para cobrar. Supervisores: lo cobrado hoy frente a la cartera que vencía ese día (puede haber bajado por abonos previos). Cobradores: lo cobrado frente al total de su cartera asignada, sin importar fechas (su cartera se renueva al cerrar cuentas)
- **Tasa de devoluciones** (% del total entregado)
- **Clientes reactivados**: clientes que ya habían pedido antes y volvieron a pedir en el período (sin considerar el tiempo entre pedidos)
- **Unidades despachadas**: unidades de pedidos entregados en el período (producto despachado), independientemente de si ya pagó
- **BPP / Índice de recaudación por cohorte**: `cobrado al corte ÷ facturado × 100`, presentado como porcentaje. Cohorte por `fecha_entrega`, contada **por pedido** (no por cliente); corte por defecto `inicio + 15 días`. **Ticket promedio** (`facturado ÷ pedidos`) y **tasa de cobro a tiempo** (`cobrado al vencer ÷ factura base × 100`) son métricas separadas. Dos modos: **sin recargos** (base, por defecto) y **con recargos**. Los cobros no verificados suman y se muestra el % verificado aparte. Rechazados/cancelados/no entregados quedan fuera; devueltos totales se reportan aparte. Ver ADR-31.

### 9.2 KPIs por Rol
| Rol | Métrica | Fórmula | Objetivo |
|-----|---------|---------|----------|
| **Promotor** | Clientes captados | Conteo clientes nuevos/día | ≥ 5 clientes/día |
| **Promotor** | Clientes reactivados | Clientes que ya habían pedido antes y volvieron a pedir en el período (sin considerar el tiempo entre pedidos) | — |
| **Promotor** | Asistencia | Días con ≥ 1 pedido registrado / días teóricos del período | ≥ 85% |
| **Supervisor** | Cobranza recuperada | Total cobrado vs deuda vencida | ≥ 90% |
| **Supervisor** | Eficiencia de ruta | Cobrado hoy vs cartera que vencía ese día (puede haber bajado por abonos previos) | — |
| **Supervisor** | Índice de recaudación de su cartera | Cobrado al corte ÷ facturado de pedidos con `supervisor_id` propio; desglose por cobrador asignado y % Cumplimiento | — |
| **Supervisor** | Stock eficiente | Entregas completadas vs stock disponible | ≥ 95% |
| **Cobrador** | Volumen cobrado | Suma de cobros registrados (USD normalizado) en su cartera | Variable según zona |
| **Cobrador** | Eficiencia de ruta | Cobrado vs total de su cartera asignada, sin importar fechas (su cartera se renueva al cerrar cuentas) | — |
| **Cobrador** | Índice de recaudación de su cartera | Cobrado al corte ÷ facturado de pedidos con `cobrador_asignado_id` propio, agregado | — |

> **BPP por rol:** el BPP se presenta como **índice de recaudación porcentual**, no como monto promedio. Owner/admin ven todo y eligen dimensión (cobrador/supervisor) y modo; supervisor ve su cartera (pedidos que entregó) y desglose por cobrador; cobrador ve solo el agregado de sus pedidos asignados. **El promotor no ve BPP ni montos.** El BPP no se atribuye por `registrado_por`; el KPI personal “Cobros registrados” sí usa ese campo y es operativo/auditoría.

> **Asistencia:** se deriva de los **pedidos realizados** (no hay check-in manual). Un día cuenta como asistido si el usuario registró al menos un pedido.

### 9.3 Métricas de Operación
- % operaciones completadas offline sin error
- Tiempo promedio sincronización al reconectar (< 10 seg)
- Reducción tiempo conciliación diaria (objetivo ≥ 70%)
- Tasa de adopción (> 85%)

> **Velocidad de envío de factura (< 1 min):** aplica a partir de Fase 3 (facturación digital); no es una métrica del MVP.

---

## 10. Prioridad del MVP

> Este cronograma es la **fuente de verdad**; `Appflow.md §1` lo refleja de forma equivalente (mismo contenido y orden).

### Fase 1 — Mínimo Producto Viable (8 semanas)
| Feature | Semana |
|---------|--------|
| Auth + Roles (JWT) | 1-2 |
| PWA base + offline storage (IndexedDB) | 1-3 |
| Clientes (captación + fotos opcionales + geo) | 2-4 |
| Pedidos (captura → evaluación → entrega) | 3-5 |
| Stock de vehículo | 4-6 |
| Cobros (registro manual, múltiples métodos) | 5-7 |
| Sync automático + KPIs básicos (Realtime) | 6-8 |
| Testing + Deployment | 8 |

### Fase 2 — Mejora de Funciones (6 semanas)
| Feature | Semana |
|---------|--------|
| Visitas programadas | 1-2 |
| Recompensas / Tabuladores | 1-3 |
| Nóminas | 2-3 |
| KPIs avanzados | 3-4 |
| Notificaciones push | 5-6 |
| Exportación para Optiroute | 5-6 |

### Fase 3 — Complejidad Avanzada (4 semanas)
| Feature | Semana |
|---------|--------|
| Facturación digital (PDF) | 1-2 |
| Envío por WhatsApp (share sheet) | 2-3 |
| Integración SENIAT (futuro) | 3-4 |

### Fase 4 — Salida y Exportación (Opcional)
| Feature | Semana |
|---------|--------|
| Backup y exportación (BD + API REST) | 1-2 |
| Dashboard ejecutivo | 3-4 |

---

## 11. Supuestos y Restricciones

### Supuestos
1. Todos los usuarios usan teléfonos personales (BYOD) Android/iOS
2. La conectividad es intermitente y pueden ocurrir **cortes eléctricos o de red de varias horas** (escenario normal, no excepcional)
3. Stock se mueve en vehículos de supervisores (consignación)
4. Único producto vendido: "Galletas Trigo de Oro 90g" (cantidad **variable** por pedido)
5. No hay requerimiento de facturación electrónica SENIAT en MVP
6. **El admin/owner crea usuarios** (no hay self-signup); el owner es quien define roles y configuraciones.
7. Las fotos son **opcionales**; se suben cifradas en reposo a Supabase Storage mediante URL firmada al sincronizar.
8. La **asistencia se deriva de los pedidos** registrados; no hay check-in manual.
9. **USD es la moneda referencial** para precios y saldos.

### Restricciones
1. Registro manual de pagos (no integración API de pagos)
2. Envío de facturas por share sheet del dispositivo (no API Meta)
3. No inventario global en MVP (solo tracking ruta)
4. Exportación para Optiroute como funcionalidad futura (no MVP)
5. Sincronización offline con política "último cambio guardado" (`version` primario)
6. Los cobros son append-only **para los demás roles**; solo `owner`/`admin` los editan o borran (soft-delete) con auditoría, y la edición invalida la verificación (re-aplicable al editar) (ADR-24, ADR-27)

---

## 12. Criterios de Aceptación

### US-1.1 Captación de cliente
- Se pueden subir **hasta 3 fotos opcionales** (fachada, doc ID frontal, cliente) desde la cámara o galería.
- La **ubicación es obligatoria**, pero no el GPS: si el fix falla, se permite el ingreso/ajuste **manual** (`ubicacion_fuente=manual`).
- Se registra la **cédula/RIF** con su tipo (`V`/`E`/`J`/`P`) y número (solo dígitos).
- El cliente se ubica por **estado → municipio → zona** y se le asigna un **cobrador**.
- El **límite de crédito** tiene un valor inicial por defecto (configurable) y es editable.
- El **score crediticio** es **calculado automáticamente** por comportamiento (no editable).
- El cliente queda guardado con `activo=true` y `version` inicial.

### US-2.1 Registro de pedido
- El pedido (venta) se crea con estado `captado` y `deuda_estado = pendiente`, con **cantidad variable** (entero > 0).
- Se elige **tipo de venta** (`credito`/`contado`); el **precio unitario** viene de la config según tipo y es **editable**.
- El servidor calcula `subtotal_usd`, `iva_usd`, `monto_total_usd` (server-authority) y `fecha_vencimiento` (15 días para crédito; 3 días para contado).
- El promotor puede **sugerir** un `supervisor_id` (opcional).
- El pedido guarda `promotor_id` como captador. Si lo crea **owner/admin**, debe elegir “Captado por” entre promotores; los demás roles se atribuyen a sí mismos.
- Si el cliente está `activo = false` y no tiene deuda, el pedido se bloquea con mensaje.

### US-2.2 Evaluación y entrega
- El supervisor **aprueba** (estado `evaluado`) o **rechaza** (estado `rechazado`, con `motivo_rechazo` opcional). **No se exige foto de evidencia**.
- Al evaluar, el supervisor **confirma o reasigna** `supervisor_id`.
- Al marcar `entregado`, se registra quién entregó: owner/admin eligen “Supervisor que entregó”; un supervisor se atribuye a sí mismo. Se lanza movimiento de stock (`tipo_movimiento=entrega`).
- El histórico de cambios de responsable queda en `pedidos_historial`.

### US-3.1 Registro de cobro
- `cobros` son append-only salvo edición y borrado lógico de `owner`/`admin` (auditoría `editado_por`/`editado_en` + soft-delete `deleted_at`; invalida verificación). Los demás roles corrigen con un movimiento nuevo.
- Cada cobro guarda moneda original, monto, `tasa_aplicada` y `monto_usd` normalizado.
- `registrado_por` es quien digitó el cobro (auditoría); `cobrador_id`/`supervisor_id` identifican a quién cobró realmente. Owner/admin eligen “Cobrado por” entre cobradores y supervisores; los demás roles se atribuyen implícitamente. Ver ADR-32.
- El **descuento por pago en USD es manual** y se registra en `pedidos.descuento_usd` (USD).
- `pedidos.monto_pagado_usd` y `deuda_estado` se recalculan en el servidor.

### Sync Offline
- Los cambios se guardan en IndexedDB (`pending`) con `version`.
- Al reconectar, se refresca la sesión de forma silenciosa y se envían por `POST /sync` en lote.
- En conflicto: **gana el mayor `version`**; el perdedor recibe `409` con el registro ganador y adopta ese estado.
- El cliente muestra badge "Pendiente de sincronizar".

---

## 13. Apéndice

### Glosario
- **PWA**: Progressive Web App
- **SENIAT**: Servicio Nacional Integrado de Administración Tributaria (Venezuela)
- **BCV**: Banco Central de Venezuela (tasa de cambio oficial)
- **Pluscode**: Sistema de código geográfico abierto de Google

### Referencias
- Supabase docs: https://supabase.com/docs
- PWA docs: https://web.dev/progressive-web-apps/
- IndexedDB API: https://developer.mozilla.org/es/docs/Web/API/IndexedDB_API

---
*Documento generado para guiar el desarrollo del ERP. Última actualización: Octubre 2026.*