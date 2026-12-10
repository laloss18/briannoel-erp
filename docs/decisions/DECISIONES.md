---
title: Registro de Decisiones (ADR) — ERP Venta de Campo en Ruta
status: Activo
owner: Project Owner
---

# DECISIONES.md — Registro de Decisiones Arquitectónicas y de Negocio

Este documento es el **registro único de decisiones** que resuelven contradicciones y huecos detectados en la validación cruzada de los documentos pilares. Cada decisión es vinculante para el PRD, TRD, User_Journeys, Backend_Schema y UX/UI.

> Jerarquía de fuentes: `docs/architecture/Backend_Schema.md` manda en **esquema y seguridad**; `docs/product/PRD.md` manda en **reglas de negocio**; este documento manda sobre **el "por qué" y las decisiones transversales**.

---

## Resoluciones de negocio base

Tomadas por el dueño del proyecto al inicio de la corrección:

| Ref | Resolución |
|-----|-----------|
| **N-1** | Se maneja **multi-moneda con USD como moneda referencial**. |
| **N-2** | Los usuarios pueden pasar **horas sin sincronizar** por cortes eléctricos o conectividad deficiente (escenario normal, no excepcional). |
| **N-3** | La **asistencia se trackea a partir de los pedidos realizados** (no hay check-in manual). |
| **N-4** | **Fotos de cliente opcionales**; la venta se enlaza al cliente ya guardado. **Rechazado** (motivo cliente) ≠ **Cancelado** (decisión admin/empresa). No se exige foto de evidencia de rechazo. |
| **N-5** | **1 pedido = 1 venta con unidades variables** (producto único, cantidad variable). |
| **N-6** | Una **misma visita puede incluir cobro, cambio y/o devolución**. |
| **N-7** | El pedido muestra **desglose de dinero**: subtotal, descuento, IVA (configurable/editable, **incluido en el precio** — ADR-26), recargo por mora (**16% único al cumplir 6 días vencido / +21d desde entrega**, sobre el total sin recargo — ADR-34) y **total a cancelar**. Ver ADR-03, ADR-17, ADR-18, ADR-26, ADR-34. |
| **N-8** | **Tipo de venta** `credito`/`contado` con **precio unitario configurable y editable por pedido**. **Contado:** 3 días para pagar; si al vencer esa ventana no está pago completo, se convierte a crédito con 15 días desde la entrega. Ver ADR-19, ADR-30. |
| **N-9** | Geografía **estado → municipio → zona**; solo **Carabobo** y **Aragua**. Ver ADR-20. |
| **N-10** | **Ajustes** edita el perfil propio (sin rol); **admin/owner** crean usuarios. **Cédula** con tipo (V/E/J/P). Ver ADR-21, ADR-22. |
| **N-11** | **No se registran cobros sin entrega**: solo los pedidos en estado `entregado` (con deuda pendiente/pagando/vencida) admiten cobro (ADR-23, enmendado por ADR-38). |
| **N-12** | **Banco emisor solo aplica a pagos en VES**; en USD no se pide ni se guarda banco. Todo pago muestra su **equivalente en la otra moneda** con la tasa usada. Ver ADR-23. |
| **N-13** | **Búsqueda y filtros ampliados**: pedidos por fecha de entrega/vencimiento (hasta), estado, tipo de venta, deuda, promotor, supervisor, zona, teléfono y cédula; cobros por fecha, banco, método, referencia y verificación; clientes por nombre, cédula o teléfono (validación nacional 11 dígitos iniciando en `0` en `validateVenezuelanPhone`). |
| **N-14** | **Editar, verificar y borrar pagos solo el dueño y administradores**, con auditoría (`editado_por`/`editado_en`) y soft-delete (`deleted_at`); editar invalida la verificación. Ver ADR-24, ADR-27. |
| **N-15** | **La cartera del cobrador son deudas vencidas asignadas al pedido** (`pedidos.cobrador_asignado_id`); el cliente **no** se asigna a un cobrador. Ver ADR-25. |
| **N-16** | **Anti-duplicados de pago**: mismo número de transacción + banco + fecha + monto + moneda ⇒ rechazado. Nro de transacción **solo números, mínimo 6 dígitos**; banco emisor **obligatorio** en pago móvil/transferencia; efectivo sin banco ni número. Ver ADR-24. |
| **N-17** | **Stock con transferencia entre vehículos** (movimientos ± con notas obligatorias) y etiqueta unificada **"Descarga"**. |
| **N-18** | **KPIs de negocio (lote 11):** *cliente reactivado* = ya había pedido antes y volvió a pedir en el período (sin considerar el tiempo entre pedidos); *unidades despachadas* = unidades de pedidos entregados en el período (independiente del pago); *cartera vencida por zona/estado* con toggle; *eficiencia de ruta* = cobrado/cartera disponible (supervisores: hoy vs vencía hoy; cobradores: total asignada sin fechas). Ayuda contextual **ⓘ** táctil y **tarjetas compactas** en todas las listas. Ver ADR-28, ADR-29. |
| **N-19** | **BPP se presenta como Índice de Recaudación por Cohorte (%): cobrado al corte ÷ facturado × 100.** Cohorte por `fecha_entrega`, solo pedidos entregados. **Ticket promedio = facturado ÷ pedidos** y **tasa de cobro a tiempo = cobrado al vencer ÷ factura base × 100** son métricas separadas. Corte por defecto `inicio + 15 días`. Dos modos: **sin recargos** (base, por defecto) y **con recargos**. Se atribuye a cobrador/supervisor; el promotor no ve BPP. Cobros no verificados suman; % verificado aparte. Ver ADR-31. |
| **N-20** | **Recargo por mora:** 16% **una sola vez**, sobre el **total de la factura sin recargo** (no sobre el saldo), al cumplir **6 días vencido** (+21 días desde la entrega). Enmendado por ADR-34. |

---

## Decisiones arquitectónicas (ADR)

### ADR-01 — Acceso del backend a la base de datos
- **Decisión:** El backend Express accede a PostgreSQL/Supabase con **`service_role`**; la autorización de negocio se aplica en **middleware Express**.
- **Consecuencia:** RLS se mantiene **completa y habilitada como red de seguridad** (necesaria además para Realtime, Storage y cualquier acceso directo del cliente). El cliente nunca recibe `service_role`.
- **Resuelve:** C11, H4 (parcial), contradicción service-role vs RLS.

### ADR-02 — Resolución de conflictos offline
- **Decisión:** **LWW (last-write-wins)** comparando `version` (primario) y `updated_at` (desempate secundario, no confiable por relojes desajustados). El servidor incrementa `version`. Si la `version` entrante es menor a la almacenada, responde **`409 Conflict` incluyendo el registro ganador**; el cliente lo adopta como estado canónico.
- **Consecuencia:** Concilia PRD ("gana el mayor version/updated_at") y TRD ("409 si version menor"). `cobros` es append-only, nunca conflictúa. Campos de dinero son server-authority.
- **Resuelve:** C9, H3 (define dónde aplica).

### ADR-03 — Modelo monetario (USD referencial)
- **Decisión:** Los **montos y saldos se almacenan en USD**. Cada pedido guarda su **desglose completo**: `precio_unitario_usd`, `subtotal_usd`, `descuento_usd`, `iva_pct`, `iva_usd`, `recargo_mora_usd` y `monto_total_usd` (= total a cancelar). Cada `cobros` guarda `monto` + `moneda` originales, `tasa_aplicada` y `monto_usd` (equivalente normalizado).
- **Fórmula (server-authority, enmienda ADR-26 — precio con IVA incluido):**
  - `subtotal_usd = precio_unitario_usd × cantidad`
  - `base_gravada = max(0, subtotal_usd − descuento_usd)`
  - `iva_usd = base_gravada × iva_pct / (100 + iva_pct)` (parte contenida, solo desglose)
  - `monto_total_usd = base_gravada + recargo_mora_usd`
  - `saldo_usd = max(0, monto_total_usd − SUM(cobros.monto_usd))`
- **Consecuencia:** KPIs suman USD sin convertir; VES solo se muestra con la tasa vigente. Se elimina `pedidos.moneda`. El descuento **ya no se resta dos veces** en el saldo (ver ADR-04).
- **Resuelve:** H1, C5 (base), N-1.

### ADR-04 — Descuento por pago en USD
- **Decisión:** El descuento es **manual**: el usuario lo aplica sobre el pedido (`pedidos.descuento_usd`, USD) y **se resta del total** (el IVA ya está en el precio; enmienda ADR-26). No se aplica automáticamente.
- **Consecuencia:** La UX debe reflejar "aplicar descuento" como acción explícita (no automática). Al ajustar el descuento, el servidor **recomputa** `iva_usd` y `monto_total_usd` (server-authority). Se conserva US-3.3.
- **Resuelve:** C5, contradicción UX §4.6 ("automáticamente").

### ADR-05 — Sesión con JWT de 15 min y offline prolongado
- **Decisión:** La operación local en IndexedDB **no requiere token válido**. Al reconectar se ejecuta **refresh silencioso** antes del flush de sincronización. Solo se exige re-login si se agota el refresh token.
- **Consecuencia:** Nunca se bloquea al usuario en pleno corte eléctrico. La cola de sync tolera antigüedad de horas.
- **Resuelve:** H2 (crítico), N-2.

### ADR-06 — Estados de pedido *(Enmendado por ADR-38)*
- **Decisión:** Se añade el estado **`rechazado`**. `cancelado` queda reservado a decisión administrativa/empresarial. Campo `motivo_rechazo` (TEXT) opcional; **sin foto de evidencia**.
- **Enum histórico:** `captado`, `evaluado`, `rechazado`, `entregado`, `cancelado`, `pagado_parcial`, `pagado_total`, `devuelto`.
- **Estado vigente (ADR-38):** Racionalizado a 5 estados (`captado`, `evaluado`, `entregado`, `cerrado`, `cancelado`) con `deuda_estado` desacoplada.
- **Resuelve:** H6, N-4.

### ADR-07 — Fotos de cliente
- **Decisión:** **Tres fotos opcionales**: `foto_fachada`, `foto_identidad` (doc ID **frontal**, sin reverso), `foto_cliente`. La venta enlaza al cliente guardado (sin nuevas capturas obligatorias).
- **Resuelve:** C8, H6, N-4.

### ADR-08 — Geolocalización
- **Decisión:** La **ubicación es obligatoria** pero no el GPS: si el fix falla, el usuario la ingresa/ajusta manualmente. Campo `ubicacion_fuente` ∈ {`gps`, `manual`}.
- **Resuelve:** C4, contradicción PRD US-1.1 vs UX §4.5.

### ADR-09 — Asignación del supervisor al pedido
- **Decisión:** `supervisor_id` es **nullable** y puede ser **sugerido por el promotor al captar**; el supervisor lo **confirma o reasigna al evaluar**.
- **Resuelve:** C6 (PRD vs TRD vs Appflow).

### ADR-10 — Zonas y asignación de clientes a cobradores
- **Decisión:** La geografía es **jerárquica**: `estados` → `municipios` → `zonas`. Un cliente pertenece a **una zona** (`clientes.zona_id`, `zonas.municipio_id`) y se **asigna a un cobrador** (`clientes.cobrador_asignado_id`). Una zona puede tener **varios cobradores**, pero cada cliente pertenece a un solo cobrador. La RLS del cobrador se filtra por `cobrador_asignado_id`.
- **Alcance:** Solo se opera en **Carabobo** y **Aragua** (ver ADR-20).
- **Consecuencia:** `clientes.zona_id` + `clientes.cobrador_asignado_id`. Se reemplaza el claim JWT `zone` (sin modelo) por datos resueltos en BD.
- **Resuelve:** C10, H6/asignación.
- **Enmienda (lote 5, ADR-25):** `clientes.cobrador_asignado_id` **se elimina**; la cartera del cobrador se define por `pedidos.cobrador_asignado_id` sobre deudas vencidas. La zona sigue compartiéndose entre cobradores.

### ADR-11 — Score crediticio
- **Decisión:** El score es **automático y derivado del comportamiento** (no editable): cumplimiento de pago (créditos saldados vs. vencidos impagos), recompra (pedidos recurrentes) y penalización por rechazos; rango 0–100. Se calcula con `lib/score.ts` en cliente y con una función/vista en el servidor. La columna `clientes.score_crediticio` queda como **caché** para reporting; la fuente de verdad es el cálculo.
- **Consecuencia:** Se elimina el campo editable de score en el formulario de cliente.
- **Resuelve:** C7, H (score manual vs calculado).

### ADR-12 — Visibilidad de deuda para el promotor
- **Decisión:** El promotor ve **el estado de deuda** (`pendiente`/`pagando`/`vencido`/`pagado`) pero **no montos ni historial de cobros**.
- **Resuelve:** M5.

### ADR-13 — Jobs programados
- **Decisión:** Se ejecutan con **`pg_cron` en Supabase**: marcar `vencido`, inactivar clientes sin pedidos (**15 días** en código actual `CUSTOMER_INACTIVITY_DAYS` y `0003_cron.sql`; la meta previa de 7 días quedó en el Drift Report), recomputar agregados.
- **Resuelve:** H12.

### ADR-14 — KPIs en tiempo real
- **Decisión:** **Triggers/funciones Postgres** actualizan `kpis_diarios` al escribir pedidos/cobros; el cliente se suscribe por **Supabase Realtime**. Offline muestra el último valor cacheado (marcado como desactualizado).
- **Resuelve:** H13, contradicción tabla diaria vs tiempo real.

### ADR-15 — Sincronización de fotos
- **Decisión:** Las fotos se suben **aparte del lote `POST /sync`**, directo a Supabase Storage con **URL firmada**; el registro sincronizable guarda la **ruta del archivo**. Reintentos independientes. Blobs en IndexedDB con política de cuota/limpieza.
- **Resuelve:** H8.

### ADR-16 — Cifrado de PII
- **Decisión:** Se usa el **cifrado en reposo de Supabase + RLS estricto en Storage + URLs firmadas de corta vida**. **Se elimina el cifrado Web Crypto en el cliente** (impedía que el supervisor descifrara lo subido por el promotor).
- **Resuelve:** H7, RNF-07 (reformulado).

### ADR-17 — IVA configurable y por pedido
- **Decisión:** El IVA tiene una **tasa global configurable** (`configuracion.iva_pct`, default 16%) y **cada pedido guarda su propia `iva_pct`**, editable/exonerable al momento de la venta. El `iva_usd` se calcula server-authority sobre `base_gravada = subtotal − descuento` como **parte contenida** en el precio (ver ADR-26).
- **Resuelve:** requisito del dueño (IVA en el desglose del pedido).

### ADR-18 — Recargo por mora único (16% — *Enmendado por ADR-34 a 6 días vencido*)
- **Decisión:** El recargo se aplica **una sola vez**, cuando el pedido cumple **6 días vencido** (+21 días desde la entrega, `configuracion.dias_mora` default `6` per ADR-34; originalmente 15 días) con saldo pendiente. La tasa es `configuracion.recargo_mora_pct` (default **16%**) y se calcula sobre el **total de la factura sin recargo**, no sobre el saldo. Se registra en `pedidos.recargo_mora_usd` y se suma a `monto_total_usd`. No se repite ni se ingresa manualmente.
- **Consecuencia:** Con crédito de 15 días, el recargo ocurre a los **21 días desde la entrega**. Un corte de BPP a los 15 días normalmente no incluye recargo. Los pagos se aplican primero a la base y luego al recargo.
- **Resuelve:** requisito del dueño (recargo por mora) y alineación con BPP.

### ADR-19 — Tipo de venta y precio unitario
- **Decisión:** Cada pedido tiene `tipo_venta` ∈ {`credito`, `contado`}. El **precio unitario** se toma de la config global (`precio_unitario_credito` / `precio_unitario_contado`) pero es **editable por pedido a discreción** (`pedidos.precio_unitario_usd`). El plazo de crédito (15 días) aplica a `credito`; `contado` usa 3 días y, si queda saldo, se convierte a crédito (ADR-30).
- **Resuelve:** requisito del dueño (precio y tipo de venta).

### ADR-20 — Geografía estado → municipio → zona
- **Decisión:** Se crean las tablas **`estados`** y **`municipios`**; `zonas.municipio_id` referencia el municipio. El alcance operativo es **Carabobo** y **Aragua**. El cliente se ubica por estado → municipio → zona.
- **Resuelve:** requisito del dueño (jerarquía geográfica).

### ADR-21 — Ajustes de perfil y gestión de usuarios
- **Decisión:** Existe una pantalla **Ajustes** para **editar los datos propios** (nombre, teléfono, correo) **sin poder cambiar el rol**. Los roles **`admin` y `owner`** pueden **crear usuarios** (nombre, teléfono, correo, contraseña, rol).
- **Consecuencia:** El rol solo lo asigna la empresa; nunca el propio usuario.
- **Resuelve:** requisito del dueño (botón Ajustes + alta de usuarios).

### ADR-22 — Cédula / RIF con tipo
- **Decisión:** El cliente guarda `cedula_tipo` ∈ {`V` (venezolano), `E` (extranjero), `J` (jurídico), `P` (pasaporte)} + `cedula_numero` (solo dígitos).
- **Resuelve:** requisito del dueño (manejo nacional/extranjero).

### ADR-23 — Cobro post-entrega, banco emisor solo VES y equivalencias de moneda
- **Decisión:**
  1. **Cobros solo tras la entrega:** `esCobrable(estado)` aplica a pedidos en estado `entregado` con saldo pendiente (ver ADR-38). El detalle del pedido, las tarjetas, la cartera `/cobros` y el formulario `CobroForm` usan el mismo criterio (`lib/domain/orders.ts`).
  2. **Banco emisor es solo VES:** el campo se muestra/valida únicamente en moneda VES; al cambiar a USD se limpia el valor y se guarda `cobros.banco_emisor = null`.
  3. **Equivalencia visible:** todo pago en USD muestra "Equivale a Bs … · tasa N Bs/USD" y todo pago en VES muestra "Equivale a $ …". La tasa se obtiene de internet (dolarapi → pydolarve) y, sin internet, se usa la **tasa guardada** (localStorage) o la **manual** (el usuario la escribe); la fuente se indica en el hint.
  4. **Catálogo de bancos:** solo entidades vigentes y verificadas ante SUDEBAN (incluye `R4 Banco (antes Mi Banco)` y `N58 Banco Digital`); se excluyen absorbidas/integradas (Delsur, Guayana) o sin evidencia (Olímpico, Rionuestro, Trujillo). `lib/bancos.ts`.
- **Consecuencia:** el backend (M9) debe rechazar cobros sobre pedidos no entregados y `banco_emisor` es nullable; `/cobros` nunca listará pedidos `captado`/`evaluado`.
- **Resuelve:** requisitos del dueño (lote 4: cobro solo tras entrega, equivalencia USD→Bs, banco emisor solo VES, corrección de bancos).

### ADR-24 — Integridad, edición y verificación de cobros
- **Decisión:**
  1. **Enmienda al append-only (N-14):** los cobros **solo los editan `owner` y `admin`** (`puedeEditarCobro`). La edición queda auditada con `cobros.editado_por` + `cobros.editado_en` y **invalida la verificación** (`verificado` vuelve a `false`). Los demás roles **nunca** editan ni borran cobros; las correcciones de otros roles siguen siendo un movimiento nuevo.
  2. **Verificación manual:** `owner`/`admin` marcan un pago como **constatado en el banco de la empresa** (`verificado`, `verificado_por`, `verificado_at`) desde `/cobros` o el detalle del pedido.
  3. **Anti-duplicados (N-16):** se rechaza un cobro si ya existe otro con el **mismo número de transacción + mismo banco (`null == null`) + misma fecha (`fecha_cobro`) + mismo monto y moneda**. El número de transacción se guarda **solo dígitos, mínimo 6**; es obligatorio en métodos con transacción (zelle, pago móvil, transferencia, binance); **banco emisor obligatorio** en pago móvil/transferencia; **efectivo sin banco ni número** (los pagos en efectivo no entran al control de duplicados).
- **Consecuencia:** `cobros` deja de ser estrictamente append-only para `owner`/`admin` (auditoría obligatoria); el schema agrega las 5 columnas de verificación/edición. El backend (M9) debe aplicar los mismos controles.
- **Resuelve:** requisitos del dueño (lote 5: editar pagos, verificación, anti-duplicados, nro solo números).

### ADR-25 — Cartera del cobrador por deuda vencida asignada al pedido
- **Decisión:**
  1. **`pedidos.cobrador_asignado_id` (nullable):** la deuda se asigna a un cobrador **manualmente desde el detalle del pedido** y **solo cuando `deuda_estado = 'vencido'`** (bloque "Cobrador de esta deuda", gestión de supervisor/admin/owner).
  2. **Baja de `clientes.cobrador_asignado_id`** (enmienda a ADR-10): un mismo cliente puede tener deudas vigentes cobradas por el supervisor que entregó y otras vencidas cobradas por un cobrador distinto. La zona **no** se asigna: se comparte.
  3. **Visibilidad:** el cobrador ve **solo sus pedidos vencidos asignados** (`filtrarPedidos`/`puedeVerPedido`) y, con eso, los clientes que los poseen (`filtrarClientes`). Los pedidos vigentes los cobra el supervisor de la entrega.
- **Consecuencia:** RLS del cobrador (M9) se filtra por `pedidos.cobrador_asignado_id = auth.uid() AND deuda_estado = 'vencido'`; se elimina `clientes.cobrador_asignado_id` y su índice/RLS.
- **Resuelve:** requisitos del dueño (lote 5: cartera por pedido vencido, no por cliente).

### ADR-26 — IVA incluido en el precio unitario
- **Decisión:**
  1. El **precio unitario ya incluye el IVA**. El total a cancelar **no suma IVA aparte**: `monto_total_usd = subtotal − descuento + recargo_mora`.
  2. `iva_usd` es la **parte contenida** del IVA (desglose): `iva_usd = base_gravada × iva_pct / (100 + iva_pct)` con `base_gravada = max(0, subtotal − descuento)`.
  3. El campo `iva_pct` sigue configurable/exonerable por pedido (0 = exento); el descuento reduce el total (el IVA ya está en el precio).
- **Enmienda:** modifica las fórmulas de ADR-03, ADR-04 y ADR-17 (ya no se suma `iva_usd` al total). La UI etiqueta el desglose como "IVA incluido (x%)".
- **Consecuencia:** el total que ve el cliente en la calle es exactamente `precio × cantidad − descuento (+ mora)`; el desglose informativo muestra cuánto del total es IVA. El backend (M9) debe aplicar la misma fórmula server-authority.
- **Resuelve:** requisito del dueño (lote 6: "el precio debe llevar IVA incluido").

### ADR-27 — Borrado de cobros y verificación como estado editable
- **Decisión:**
  1. **Borrar cobros (enmienda al append-only de N-14/ADR-24):** `owner` y `admin` pueden **eliminar un cobro** (`deleteCobro`, `puedeEditarCobro`). Es **soft-delete** (`cobros.deleted_at`), nunca borrado físico: el registro es sincronizable y la auditoría debe conservarse. Tras borrar se **recalcula la deuda del pedido** (`monto_pagado_usd`, `estado`, `deuda_estado`). Los demás roles **nunca** borran.
  2. **Verificación como estado editable:** además del botón de acción rápida en `/cobros`, el formulario de **edición** de un cobro expone la verificación como un **estado** que el editor (`owner`/`admin`) puede fijar. Guardar la edición invalida la verificación (ADR-24) y, si el editor la marcó, se **re-aplica** en el mismo flujo.
  3. **Tasa sin sigla "BCV":** la UI deja de nombrar la tasa como "BCV" (labels, hints y aria-labels) porque puede ser una tasa manual distinta del BCV. Se mantiene el nombre interno `tasa_bcv`/`obtenerTasaBcv` (fuente de datos) y los campos del schema.
- **Consecuencia:** el schema agrega `cobros.deleted_at` (soft-delete, índice parcial `WHERE deleted_at IS NULL`); el backend (M9) debe aplicar el mismo soft-delete y el recálculo de deuda server-authority.
- **Resuelve:** requisitos del dueño (lote 7: borrar pagos, verificación como estado, quitar "BCV" de la UI).

### ADR-28 — Definiciones de KPIs de negocio (lote 11)
- **Decisión:**
  1. **Cliente reactivado / recuperado:** cliente que **ya había pedido antes** y **volvió a pedir dentro del período**, **sin considerar el tiempo transcurrido** entre un pedido y otro. Se cuenta una vez por período (pedidos no terminales). *(Nota: en código actual `lib/domain/kpis/executive.ts` exige `inactiveDays > 15`; ver Drift Report).*
  2. **Unidades despachadas:** suma de las unidades de los pedidos **entregados en el período** (`fecha_entrega` dentro del rango), **independiente de si el cliente ya pagó**. Es la medida de producto que salió al cliente; **no** se muestra "unidades vendidas" como KPI distinto.
  3. **Cartera vencida por zona / estado:** el saldo `vencido` se agrupa por **zona** (por defecto) o por **estado geográfico** (derivado zona → municipio → estado) con un **toggle** Zona/Estado; se muestra en gráfico de barras, ordenado de mayor a menor saldo.
  4. **Eficiencia de ruta (definición):** cobro efectivo sobre la **cartera disponible para cobrar**. Para **supervisores**: lo cobrado hoy frente a la cartera que **vencía ese día** (nota: ese volumen puede haber bajado antes por abonos previos). Para **cobradores**: lo cobrado frente al **total de su cartera asignada, sin importar fechas**, porque su cartera se renueva al cerrar cuentas.
- **Consecuencia:** los KPIs de gerencia agregan las tarjetas "Clientes reactivados" y "Unidades despachadas", y la sección "Cartera vencida por zona" con toggle; el mismo KPI de reactivados aplica al promotor. El backend (M9) debe calcular estas métricas server-authority con las mismas definiciones.
- **Resuelve:** requisitos del dueño (lote 11: reactivados, unidades despachadas, cartera vencida por zona/estado, aclaración de eficiencia de ruta).

### ADR-29 — Ayuda contextual táctil y tarjetas optimizadas (lote 11)
- **Decisión:**
  1. **Ayuda contextual (ⓘ):** las métricas se explican con un **icono `ⓘ` táctil** (`components/ui/info-hint.tsx`) que abre una **nota breve** al tocarlo; funciona igual en móvil y escritorio (sin gestos ocultos, sin tooltips solo-hover). Se cierra al tocar fuera o con `Escape`. Se aplica a **todas** las tarjetas de KPI y a la sección de cartera vencida.
  2. **Tarjetas optimizadas por componente:** cada tipo de tarjeta define su jerarquía visual específica para maximizar legibilidad y minimizar espacio desaprovechado:
     - **Cobros:** nombre del cliente (texto principal, truncado), fecha/hora, monto USD (negrita, tamaño mayor), chips de método de pago y estado de verificación (alineados a la derecha, mismo nivel). El botón de **Verificar** se ubica alineado a la derecha, al mismo nivel que los chips.
     - **Pedidos:** nombre del cliente, fecha y identificador del pedido, montos (si aplica), chips de estado, tipo de venta y unidades (texto inline: "14 unidades"). El botón de **Editar** se encuentra en el menú contextual `⋯`.
     - **Clientes:** foto, nombre, zona/dirección, deuda (texto simple, no chip) y score/estrellas. Acciones secundarias en menú `⋯` top-right.
     - **Stock:** cantidad con signo (±), fecha, nota (si aplica), tipo de movimiento como chip pequeño. Todas las acciones en menú `⋯` top-right.
  3. **Espaciado y tipografía:** se reduce el padding interno de las tarjetas (de `p-4` a `p-2` o `p-3`), se optimizan los tamaños de fuente (uso de `text-xs` y `text-sm` donde antes había `text-base`), y se eliminan márgenes verticales innecesarios entre elementos.
- **Consecuencia:** las tarjetas son más compactas manteniendo una jerarquía visual clara. Los smoke tests se actualizan para reflejar el nuevo posicionamiento de elementos (ej. botón Verificar al nivel de chips, menú top-right). `InfoHint` sigue usando el patrón accesible de `ActionSheet`.
- **Resuelve:** requisitos del dueño (lote 11: tooltips de ayuda, tarjetas más compactas y mejor jerarquía de información en todas las listas).

### ADR-30 — Conversión de contado impago a crédito
- **Decisión:**
  1. **Ventana de contado:** un pedido `contado` tiene **3 días** para pagarse completo (`configuracion.ventana_contado_dias`, default 3).
  2. **Conversión automática:** si al tercer día conserva saldo, un job `pg_cron` lo convierte a `tipo_venta = 'credito'`, fija `fecha_vencimiento = fecha_entrega + 15 días` y guarda `tipo_venta_original = 'contado'` + `convertido_a_credito_at`.
  3. **Trazabilidad *(Enmendado por ADR-33)*:** Al convertirse a crédito, su **precio unitario se actualiza al precio vigente de crédito** (`precioUnitarioCredito`) y el pedido pasa a computar como crédito para recargo y cobranza.
- **Consecuencia:** un contado impago no genera recargo al vencer la ventana de 3 días; el recargo aplica recién a los **6 días vencido** como crédito (21 días desde la entrega, ADR-34). La UI debe mostrar que el pedido nació como contado y fue convertido.
- **Resuelve:** requisito del dueño (contado con plazo corto y conversión a crédito).

### ADR-31 — Índice de recaudación por cohorte (BPP)
- **Decisión:**
  1. **Métrica principal:** el BPP se muestra como **Índice de Recaudación por Cohorte (%) = cobrado al corte ÷ facturado × 100**. No es un promedio de dinero por pedido; ese dato se presenta aparte como **ticket promedio** (`facturado ÷ pedidos`).
  2. **Cohorte:** por `fecha_entrega` dentro del rango; el corte por defecto es `inicio + 15 días`. Si el corte es futuro, se calcula hasta hoy y se marca **parcial**. Los pedidos se cuentan **una vez** aunque repitan cliente.
  3. **Numerador:** `SUM(cobros.monto_usd)` de esos pedidos con `fecha_cobro <= corte`. Los cobros **no verificados suman**; se muestra el % verificado como indicador aparte. Lo cobrado después del corte se informa como **recuperación posterior**.
  4. **Tasa de cobro a tiempo:** pagos recibidos hasta la fecha de vencimiento ÷ factura base × 100. Es una métrica distinta del índice y siempre se calcula sobre la base, sin recargos.
  5. **Exclusiones:** `cancelado` y pedidos no entregados quedan fuera; los devueltos totalmente se reportan aparte. El índice no se castiga por un pedido que aún no ha vencido. *(Nota: ver en Drift Report la diferencia actual en `lib/domain/kpis/bpp.ts`).*
  6. **Atribución por persona:** índice y **% Cumplimiento** (`cobrado ÷ facturado × 100`) por cartera (`cobrador_asignado_id` y `supervisor_id`); “sin asignar” se muestra con advertencia y acción de reasignación. El **promotor no es dimensión BPP**. El recaudado real en Bs y USD se conserva como dato de detalle.
  7. **Dos modos de cálculo:** `base` (por defecto) usa el total sin recargo; `total` usa el total vigente con recargo aplicado. Ambos comparten cohorte y corte; el pendiente y el índice se recalculan según el modo. Los contados impagos se tratan como crédito desde su conversión.
  8. **Visibilidad:** promotor no ve BPP ni montos; cobrador ve el agregado de sus pedidos asignados y supervisor el de los pedidos que entregó. Owner/admin ven todo y eligen la dimensión.
  9. **“Cobros gestionados” deja de formar parte del BPP.** El KPI personal “Cobros registrados” se agrupa por `registrado_por` y es operativo/auditoría; no se atribuye como cobranza de la cartera.
- **Consecuencia:** el cálculo histórico estable requiere snapshots de cartera y recargo en backend; el frontend actual usa los datos disponibles y lo advierte. La UI debe explicar con ayuda contextual que el índice es porcentual y que el ticket promedio es otra métrica.
- **Resuelve:** requisito del dueño (KPI de buenos pagadores justo y no manipulable por agrupación de clientes), evitando confundir recaudación con ticket promedio.

### ADR-32 — Atribución explícita de captación, entrega y cobro
- **Decisión:**
  1. **Captación:** `pedidos.promotor_id` identifica al promotor que captó la venta. Al crear o editar un pedido, **owner/admin deben elegir** “Captado por”; promotor/supervisor/cobrador usan su propio usuario.
  2. **Entrega:** `pedidos.supervisor_id` identifica al supervisor asignado y, al marcar `entregado`, a quien realizó la entrega. **Owner/admin deben elegir** “Supervisor que entregó”; un supervisor que entrega se atribuye a sí mismo. El histórico de cambios queda en `pedidos_historial`.
  3. **Cobro:** `cobros.registrado_por` es el **operador que digitó** el pago (auditoría). `cobros.cobrador_id` y `cobros.supervisor_id` identifican a **quién cobró realmente**. Owner/admin deben elegir “Cobrado por” entre cobradores/supervisores; los demás roles se atribuyen implícitamente.
  4. **Lectura:** el cobrador real se resuelve con prioridad `cobrador_id` → `supervisor_id` → `registrado_por`. No se sobrescribe `registrado_por` para “corregir” la atribución.
  5. **Visibilidad:** solo owner/admin ven los selectores de atribución; los demás roles ven la atribución como dato de solo lectura.
- **Consecuencia:** los KPIs de cobranza y BPP usan la atribución real del cobro, no el operador que digitó. Editar un cobro no cambia su atribución; si se equivocó, se corrige con un movimiento nuevo (ADR-24/ADR-27).
- **Resuelve:** ambigüedad entre “quién registró” y “quién cobró”, y pedidos creados por gerencia a nombre de otra persona.

### ADR-33 — Recálculo de precio unitario en conversión Contado a Crédito
- **Decisión:** Cuando un pedido acordado como "contado" no es cancelado en su totalidad al expirar la ventana de 3 días desde la entrega, se convierte automáticamente a crédito a 15 días desde la entrega, y su **precio unitario se actualiza al precio vigente de crédito** (`precioUnitarioCredito`).
- **Consecuencia:** Se recalculan de forma server-authority `subtotal_usd`, `iva_usd` (si aplica) y `monto_total_usd`. Esto elimina el incentivo perverso de solicitar pedidos como "contado" con precio preferencial sabiendo que se pagará a crédito.
- **Resuelve:** Clarificación operativa del dueño sobre financiamiento y penalización por incumplimiento de la ventana de contado.

### ADR-34 — Calibración del Ciclo de Deuda y Mora (+21 días)
- **Decisión:** El ciclo de cobro de un pedido a crédito de 15 días se estructura en 3 tramos bien diferenciados:
  1. **Días 1 a 15 desde entrega:** Crédito activo (dentro de plazo / `en_curso`).
  2. **Días 16 a 21 desde entrega (días 1 a 6 post-vencimiento):** Pedido `vencido` sin recargo de mora. Período de gestión directa del supervisor.
  3. **Días +21 desde entrega (> 6 días post-vencimiento):** Pedido `moroso`. El **recargo único por mora del 16%** sobre la base imponible se aplica únicamente al ingresar en este estado. Se asigna a gestión de cobranza especializada (`cobrador_asignado_id`).
- **Consecuencia:** `CONFIG_DEFAULTS.diasMora = 6`. Evita cargar recargos punitivos a clientes que pagan en los primeros días de retraso y focaliza el recargo exclusivamente en morosidad real.
- **Resuelve:** Clarificación del dueño sobre cuándo un cliente es considerado moroso y cuándo detona el recargo del 16%.

### ADR-35 — KPIs Operativos y Preventivos en Ruta
- **Decisión:** Se integran 3 módulos métricos accionables en el tablero de KPIs:
  1. **Calidad de Cartera por Promotor:** Mide el % de pedidos captados por cada promotor que terminan en morosidad (+21 días). Permite a la gerencia premiar promotores con cartera sana y frenar colocaciones de riesgo.
  2. **Proyección de Cobranza a 7 Días:** Calendario de flujo de caja esperado en USD y desglose por zona para priorizar la ruta semanal de cobranza con mayor retorno.
  3. **Cobranza Preventiva (Días 11 al 14):** Lista priorizada de pedidos próximos a vencer (a 1-4 días) con saldo pendiente para realizar visita o contacto preventivo antes del vencimiento.
  4. **Protección de Datos a Promotores:** Se reitera y blinda que el promotor nunca ve montos en USD, saldos ni historial de cobros de clientes o pedidos, para evitar cobros no autorizados o invasión de funciones del supervisor.
- **Consecuencia:** Los KPIs pasan de ser un reporte contable retrospectivo a una herramienta preventiva y de optimización de rutas de campo.
- **Resuelve:** Requerimiento del dueño para maximizar el valor de la analítica del ERP en ruta.

### ADR-36 — Gestión de Precios de Venta por Producto y Venta Multi-producto
- **Decisión:** Los roles `owner` y `admin` tienen facultad exclusiva para configurar y actualizar los precios unitarios base de venta a crédito y a contado desde el panel de ajustes (`/mas/ajustes`).
  1. **Moneda referencial:** Los precios se configuran en USD por unidad (`precio_unitario_credito` y `precio_unitario_contado`).
  2. **Catálogo de productos:** Actualmente el catálogo cuenta con el producto principal "Galletas Trigo de Oro 90g". La arquitectura de configuración (`configuracion`, `AppConfig`) y de persistencia queda desacoplada para admitir múltiples productos con precios independientes en futuras iteraciones.
  3. **Adopción en pedidos:** Todo pedido nuevo adopta automáticamente el precio base vigente según su tipo de venta (`credito` o `contado`), manteniendo la posibilidad de ajuste manual en el pedido si el rol tiene permiso.
- **Consecuencia:** Se elimina el hardcodeo de precios y se permite a la empresa reaccionar ágilmente a cambios de costos o políticas de pricing sin necesidad de despliegues de código.
- **Resuelve:** Requerimiento del dueño para modificar precios de productos con miras a ventas multi-producto.

### ADR-37 — Cierre de Caja y Conciliación Masiva en Ruta
- **Decisión:** Los roles con facultad de verificación (**`owner` y `admin`**, según ADR-24) disponen de un panel de arqueo de caja diario en vivo (`CierreCajaResumen`) en `/cobros` con desglose por método de pago (`efectivo_usd`, `efectivo_bs`, `pago_movil`, `transferencia`, `zelle`) e indicador de avance porcentual. Se incorpora un modo de selección múltiple con barra flotante inferior (`BarraConciliacionLote`) y modal de confirmación auditada (`ModalVerificacionLote`) para verificar cobros por lote en 1 toque. (`supervisor` visualiza el resumen de caja sin facultad de verificación bancaria).
  1. **Moneda y equivalencias:** Moneda referencial en USD (`monto_usd`), desglosando los montos en bolívares (`VES`) usando el monto exacto registrado o la tasa de cambio aplicada (`monto_usd * tasa_aplicada`).
  2. **Control de acceso y roles:** Solo los roles verificadores pueden activar el modo de selección, ver los checkboxes en las tarjetas de cobro y disparar la conciliación en lote. Los promotores no acceden a cobros y los cobradores ven únicamente sus cobros asignados sin herramientas de cierre masivo.
  3. **Auditoría e invalidación atómica:** La verificación en lote actualiza los campos `verificado`, `verificado_por`, `verificado_at` y `updated_at` de todos los registros seleccionados en una única operación atómica que invalida la clave reactiva `"cobros"` del `dataCache`, evitando múltiples re-renderizados innecesarios.
  4. **Ergonomía:** Panel colapsable para no obstaculizar la vista en móviles, targets táctiles mínimos de $44\times 44\text{px}$ y modal de confirmación con detalle antes de la ejecución definitiva.
- **Consecuencia:** Reduce el tiempo diario de cierre de jornada y conciliación bancaria de ~40 minutos a < 2 minutos por supervisor/dueño, eliminando errores de conteo manual.
- **Resuelve:** Flujo crítico de cierre de caja diaria y conciliación rápida de cobros de ruta.

### ADR-38 — Racionalización de Estados de Pedido a 5 Estados Operativos y Cierre Manual con Umbral Residual
- **Decisión:** Se reestructura la máquina de estados de pedidos (`EstadoPedido`), eliminando redundancias con el eje financiero (`deuda_estado`) y consolidando el ciclo en exactamente 5 estados operativos:
  1. **`captado`:** Preventa / digitación inicial por promotor o administración.
  2. **`evaluado`:** Aprobado por el supervisor de ruta, listo para carga y despacho.
  3. **`entregado`:** Mercadería entregada físicamente al cliente. La cobranza corre exclusivamente en su propio eje (`deuda_estado`: `pendiente`, `pagando`, `vencido`, `pagado`). Se eliminan `pagado_parcial` y `pagado_total` de `EstadoPedido`.
  4. **`cerrado`:** Pedido concluido operativamente y liquidado en su totalidad. Se alcanza automáticamente cuando el saldo deudor llega a $0.00 (`monto_pagado_usd >= monto_total_usd`).
  5. **`cancelado`:** Estado terminal unificado que consolida cancelaciones administrativas, rechazos en puerta por el cliente y devoluciones totales (con motivo registrado en `motivo` / `motivo_rechazo` dentro del historial y sin afectar stocks erróneamente). Se eliminan `rechazado` y `devuelto` como estados de primer orden.
- **Cierre Manual de Cuentas por Saldo Residual:**
  1. **Atribución:** Exclusiva para `owner` y `admin`.
  2. **Umbral Configurable:** Parámetro `configuracion.umbral_cierre_manual_usd` (por defecto hasta **$1.00 USD**, configurable en `/mas/ajustes`).
  3. **Condición de Disparo:** Saldo pendiente $> 0$ y $\le \text{umbral}$.
  4. **Registro Contable y Auditoría:** Se conservan intactos `monto_total_usd` y `monto_pagado_usd` para auditoría contable. Se asientan `saldo_condonado_usd`, `cerrado_por`, `cerrado_at` y `motivo_cierre`. El saldo computable pasa a ser:
     $$\text{saldo\_pendiente\_usd} = \max(0, \text{monto\_total\_usd} - \text{monto\_pagado\_usd} - \text{saldo\_condonado\_usd})$$
  5. **Transición:** El pedido pasa a estado `cerrado` y `deuda_estado` a `pagado`.
- **Consecuencia:** Elimina la doble contabilidad de estados entre entrega y cobro, simplifica los filtros en un 38%, y otorga a la gerencia una herramienta ágil para cerrar cuentas con pequeñas diferencias de redondeo o centavos sin descuadrar la auditoría contable.
- **Resuelve:** Redundancia en estados de pedidos y necesidad operativa de cierre manual de saldos residuales insignificantes.

### ADR-39 — Billetera de Cliente / Gestión de Saldo a Favor por Sobrepago
- **Decisión:** Cuando un cobro asentado sobre un pedido supera el saldo pendiente de dicho pedido ($\text{cobro.monto\_usd} > \text{saldo\_pendiente\_usd}$), el excedente no se pierde ni se rechaza arbitrariamente, sino que se acredita de forma automática a la **billetera / saldo a favor del cliente** (`clientes.saldo_a_favor_usd`).
  1. **Satisfacción del Pedido:** El pedido imputa el monto exacto necesario para extinguir su deuda, alcanzando saldo $0.00 y transicionando inmediatamente a `estado = 'cerrado'` y `deuda_estado = 'pagado'`.
  2. **Acreditación del Excedente:**
     $$\text{monto\_excedente\_usd} = \text{cobro.monto\_usd} - \text{saldo\_pendiente\_usd}$$
     $$\text{clientes.saldo\_a_favor\_usd} = \text{clientes.saldo\_a_favor\_usd} + \text{monto\_excedente\_usd}$$
  3. **Aplicación del Saldo a Favor:**
     - En pedidos futuros o deudas vigentes del mismo cliente, el usuario puede seleccionar **"Aplicar saldo a favor de billetera"** como forma de pago (parcial o total), generando un movimiento contable de compensación sin exigir nuevo flujo de caja al cliente.
     - En el detalle del cliente y tarjetas de cobro se muestra la pastilla destacada *"Saldo a favor: $X.XX USD"*.
  4. **Auditoría y Reintegro en Efectivo:**
     - El origen del saldo a favor queda trazado al ID del cobro y pedido original.
     - Si el cliente solicita la devolución física en efectivo de su saldo a favor, esta acción es de facultad exclusiva de `owner` o `admin` mediante un comprobante de reintegro auditado.
- **Consecuencia:** Resuelve la fricción operativa de pagos electrónicos redondeados (Pago Móvil, transferencias o Zelle en montos cerrados), evita descuadres en el arqueo de caja de los cobradores, fideliza al comerciante y provee un mecanismo contable formal y transparente para abonos anticipados.
- **Resuelve:** Manejo formal de pagos que superan el saldo del pedido (Enfoque 2 — Billetera de Cliente).

### ADR-40 — Motor Offline-First con IndexedDB y Service Worker Serwist
- **Decisión:** La aplicación implementa arquitectura offline-first completa para operar sin internet en rutas con mala cobertura o cortes eléctricos:
  1. **Almacenamiento Local (IndexedDB con `idb`):**
     - Base de datos `briannoel-erp-v1` con 3 almacenes canónicos (TRD §5.1):
       - `synced`: Guarda el estado consolidado de todas las entidades (`clientes`, `pedidos`, `cobros`, `zonas`, `productos`, `stock`, `perfiles`, `tasas`, `configuracion`). Dispone de auto-seed al primer arranque.
       - `pending`: Cola FIFO de mutaciones offline (`PendingMutation`).
       - `blobs`: Adjuntos binarios y fotos para subida desacoplada.
     - `IndexedDbDataProvider` garantiza lectura a 0ms de latencia y persistencia total entre recargas de navegador (`F5`).
  2. **Resolución de Conflictos LWW (ADR-02):**
     - Sincronización automática silenciosa al recuperar señal (`window.ononline`).
     - `version` entero es el criterio primario de resolución. Si la versión local $\ge$ versión remota, la mutación se aplica y avanza.
     - Si la versión remota es mayor, se emite conflicto `409 Conflict`, adoptando la versión canónica del servidor y notificando al usuario mediante `SyncConflictToast`.
  3. **Control y Feedback en Interfaz:**
     - `OfflineBadge` dinámico en cabecera: muestra *"En línea"* al día, *"X pendientes · Sincronizar"* con botón de 1-tap, o *"Sin conexión (X pendientes localmente)"*.
  4. **PWA y Service Worker con Serwist:**
     - Precache de activos estáticos y App Router con fallback offline mediante `@serwist/next` compilado con webpack.
     - `manifest.webmanifest` con iconos 192px/512px y modo `standalone`.
- **Consecuencia:** Los usuarios de ruta (promotores, supervisores, cobradores) pueden tomar pedidos, registrar cobros y consultar catálogos sin señal durante horas; al restablecerse la red, los cambios se propagan de forma transparente y consistente.
- **Resuelve:** Requerimiento fundamental de venta de campo offline-first (PRD §3.1, TRD §5, ADR-02, ADR-05).

### ADR-41 — Generación Offline de Hoja de Ruta y Cartera de Cobro en PDF
- **Decisión:** Implementar un generador de documentos PDF que opera íntegramente en el cliente (Browser-side / Offline) para emitir la **Hoja de Ruta Operativa de Cartera de Cobro**.
  1. **Contenido Operativo de Campo:**
     - Encabezado: Fecha de emisión, cobrador asignado, zonas incluidas, total de clientes asignados, tasa referencial vigente del día y tasa personalizada si aplica (sin sigla "BCV", ADR-27).
     - Bloque Resumen: Cartera total exigible ($ y Bs), monto vencido ($ y Bs), monto por vencer ($ y Bs).
     - Tabla / Tarjetas de Ruta: Agrupadas por zona o secuencia de cobro con Nombre del Comercio/Titular, Cédula/RIF, Teléfono de contacto, Dirección completa con punto de referencia, Nro de Pedido, Fecha de Entrega, Días de crédito transcurridos y Días de mora.
     - Casillas de Anotación Física en Calle: Casilla de verificación `[ ]`, espacio en blanco para registrar: Monto Recibido ($ / Bs), Método de Pago, Nro de Comprobante / Referencia, y Línea de Firma del Cliente / Cobrador.
  2. **Tecnología y Resiliencia:** Generado localmente mediante librerías client-side y estilos `@media print`, sin depender de conectividad ni de invocaciones a endpoints de servidor para su compilación.
  3. **Accesibilidad:** Accesible directamente desde `/cobros` mediante botón destacado con filtros por cobrador, zona y rango de fechas.
- **Consecuencia:** Los cobradores y supervisores disponen de un instrumento físico o digital visual de alta densidad informativa para operar en zonas sin señal celular, con capacidad de conciliación manual al regresar a base.
- **Resuelve:** Necesidad operativa de consulta rápida en calle y respaldo físico ante contingencias de batería o señal.

### ADR-42 — Gestión de Flujo de Efectivo Multi-Caja y Control de Egresos en Ruta
- **Decisión:** Establecer un módulo de Tesorería y Flujo de Efectivo con arquitectura **Multi-Caja Operativa**:
  1. **Catálogo de Cajas y Cuentas (`cajas_cuentas`):**
     - Subdivisión formal de saldos por ubicación y divisa:
       - `Caja Efectivo USD` (bóveda / custodia en dólares billete).
       - `Caja Efectivo Bs` (efectivo en bolívares recaudado en ruta).
       - `Bancos Nacionales Bs` (cuentas corrientes para Pago Móvil / Transferencias nacionales).
       - `Cuentas Digitales USD` (Zelle, cuentas internacionales, USDT).
  2. **Clasificación de Movimientos (`flujo_caja_movimientos`):**
     - **Ingresos:** Cobros verificados de pedidos a crédito, ventas de contado recaudadas, aportes de capital y transferencias entre cajas.
     - **Egresos Operativos:** Combustible/gasolina, viáticos/alimentación en ruta, mantenimiento de vehículos, peajes/estacionamiento, fletes, pago de nóminas, compras a proveedores y gastos generales.
  3. **Gobernanza y Aprobación de Egresos en Ruta:**
     - Los supervisores de ruta pueden registrar egresos operativos generados durante la jornada (con foto de factura/ticket adjunta) en estado `pendiente_aprobacion`.
     - Solo los roles `owner` y `admin` pueden aprobar o rechazar egresos, consolidar el arqueo diario y realizar traspasos entre cuentas/cajas.
     - Promotores no tienen visibilidad ni acceso a saldos de tesorería ni egresos de la empresa.
- **Consecuencia:** Cuadre exacto entre cobranza recaudada y gastos operativos de ruta, trazabilidad de desvíos de caja en tiempo real y soporte multi-moneda referencial.
- **Resuelve:** Control de fugas de capital en ruta y unificación de tesorería física y bancaria en Venezuela.

### ADR-43 — Nóminas Híbridas: Salario Base + Comisiones por Venta/Cobranza + Adelantos
- **Decisión:** Implementar un sistema de nómina periódica (semanal o quincenal) adaptado al modelo de compensación comercial del ERP:
  1. **Estructura de Compensación:**
     - **Salario Base:** Asignación fija por colaborador según su rol (`promotor`, `cobrador`, `supervisor`, `admin`).
     - **Comisiones de Venta:** Calculadas automáticamente a partir de los pedidos efectivamente entregados por el colaborador en el período (tasa fija en USD por unidad/bulto entregado o % de venta).
     - **Comisiones de Cobranza:** Calculadas automáticamente a partir de los cobros verificados imputados al cobrador en el período (bono de recaudación puntual BPP o % sobre monto recuperado).
     - **Bonos Adicionales:** Bonos manuales por cumplimiento de metas o asistencia.
  2. **Deducciones y Adelantos (`nominas_adelantos`):**
     - Registro de anticipos de sueldo o préstamos autorizados durante el ciclo, que se descuentan automáticamente del neto a pagar en la liquidación del período.
     - Deducciones por mermas no justificadas o descuadres de stock/caja.
  3. **Ciclo de Estados y Vínculo con Tesorería:**
     - Ciclo: `borrador` $\rightarrow$ `aprobada` $\rightarrow$ `pagada`.
     - Al marcar un período como `pagada`, el sistema genera automáticamente los movimientos de egreso en el módulo de Flujo de Efectivo (`flujo_caja_movimientos`), debitando de la caja/cuenta seleccionada (USD efectivo o Bs transferido a la tasa del día).
     - Generación de Recibo de Pago Digital consultable por el colaborador en su perfil de usuario (`/mas/perfil`).
- **Consecuencia:** Liquidación transparente y automatizada del personal de campo, alineando incentivos comerciales con la cobranza real sin recálculos manuales en hojas de cálculo externas.
- **Resuelve:** Brecha en el cálculo de incentivos y dispersión de pagos de personal.

---

## Decisiones de diseño propuestas (vetables)

| Ref | Decisión propuesta |
|-----|--------------------|
| D-1 | `clientes.zona_id` referenciando catálogo `zonas`. |
| D-2 | `pedidos.moneda` se sustituye por `monto_total_usd` (USD fijo). |
| D-3 | `supervisor_id` es un campo único (sugerido → confirmado; el histórico queda en `pedidos_historial`). |
| D-4 | Devolución **parcial** no cambia `estado`; devolución **total** transiciona a `cancelado` (enmendado por ADR-38). |
| D-5 | Renombrar `current_role()` → `app_current_role()` para no colisionar con la palabra reservada SQL `CURRENT_ROLE`. |
| D-6 | Reemplazar `next-pwa` por **Serwist** (`@serwist/next`) por compatibilidad con Next 16. |
| D-7 | Endpoints API bajo prefijo `/v1`, con paginación y contrato de errores uniforme. |
| D-8 | Tabla `pedidos_historial` para auditoría de transiciones de estado. |

---

## Mapeo de hallazgos → resolución

### Contradicciones críticas

| ID | Hallazgo | Estado | Resuelto en |
|----|----------|--------|-------------|
| C1 | Cronograma Fase 1 desincronizado PRD vs Appflow | Resuelto | PRD §10, Appflow §1 |
| C2 | "KPIs en tiempo real" MVP y a la vez Fase 2 | Resuelto | PRD §3.1/§10, ADR-14 |
| C3 | Nóminas/Recompensas sin fase | Resuelto | PRD §10, Appflow §1 |
| C4 | Geolocalización bloqueo vs override | Resuelto | ADR-08 |
| C5 | Descuento USD automático vs manual | Resuelto | ADR-04 |
| C6 | Momento de `supervisor_id` | Resuelto | ADR-09 |
| C7 | Score manual vs calculado | Resuelto | ADR-11 |
| C8 | Fotos ID frente/reverso vs 1 campo | Resuelto | ADR-07 |
| C9 | LWW vs 409 | Resuelto | ADR-02 |
| C10 | "Clientes asignados" sin modelo | Resuelto | ADR-10 |
| C11 | RLS vs service_role sin definir | Resuelto | ADR-01 |
| C12a | Signup vs no self-signup | Resuelto | TRD §4.1/§4.12 |
| C12b | Fotos UUID vs URL | Resuelto | Backend_Schema (ruta de archivo) |
| C12c | Role en JWT vs profiles | Resuelto | TRD §6, Backend_Schema RLS |
| C12d | Stock exclusivo supervisor vs cobrador | Resuelto | Backend_Schema RLS, PRD §7.2 |
| C12e | Journey 2 depende de push | Resuelto | Appflow Journey 2 |
| C12f | KPI factura en MVP | Resuelto | PRD §9.3 |
| C12g | Regla 7 días sin pedidos ausente del PRD | Resuelto | PRD §7.6 |

### Huecos

| ID | Hallazgo | Estado | Resuelto en |
|----|----------|--------|-------------|
| H1 | Fórmula de dinero multi-moneda | Resuelto | ADR-03 |
| H2 | Sesión offline vs JWT 15 min | Resuelto | ADR-05 |
| H3 | `version` ausente en tablas syncables | Resuelto | Backend_Schema |
| H4 | RLS incompleto | Resuelto | Backend_Schema RLS |
| H5 | Asistencia sin fuente de datos | Resuelto | ADR (N-3), PRD §9.2 |
| H6 | Rechazo sin campos | Resuelto | ADR-06 |
| H7 | Cifrado y claves sin diseño | Resuelto | ADR-16 |
| H8 | Sync de fotos sin plan | Resuelto | ADR-15 |
| H9 | `monto_total` calculado por quién | Resuelto | Backend_Schema (server-authority) |
| H10 | Unidades inconsistentes | Resuelto | ADR (N-5) |
| H11 | Endpoints fantasma / soft-delete | Resuelto | TRD §4 |
| H12 | Jobs sin design | Resuelto | ADR-13 |
| H13 | "Tiempo real" vs `kpis_diarios` | Resuelto | ADR-14 |
| H14 | Consentimiento PII sin campo | Resuelto | Backend_Schema `clientes.consentimiento` |
| H15 | Aprobación de ruta sin flujo | Documentado | Appflow Journey 1 |

### Menores y mejoras

| ID | Hallazgo | Estado |
|----|----------|--------|
| M1 | `visitas.pedido_id` requerido pero nota dice búsqueda directa | Resuelto |
| M2 | Enum `visitas.tipo` con `cambio` indefinido | Resuelto (multi-acción) |
| M3 | Dos máquinas de estado acopladas | Documentado |
| M4 | Devolución parcial | Resuelto (D-4) |
| M5 | Promotor ve deuda | Resuelto (ADR-12) |
| M6 | KPI cobrador sin fórmula | Documentado |
| M7 | Appflow Fase 1 sin testing/deploy | Resuelto |
| M8 | `cobros.updated_at` en tabla append-only | Aceptado (inofensivo) |
| Mej-1 | Esquema duplicado TRD/Schema | Resuelto |
| Mej-2 | `current_role()` colisiona con keyword | Resuelto (D-5) |
| Mej-3 | Índices incompletos | Resuelto |
| Mej-4 | Sin auditoría de transiciones | Resuelto (`pedidos_historial`) |
| Mej-5 | `next-pwa` abandonado | Resuelto (D-6) |
| Mej-6 | README default + CLAUDE.md vacío | Resuelto |
| Mej-7 | Sin ADRs | Resuelto (este documento) |
| Mej-8 | Migración de derivados | Documentado (TRD §9) |
| Mej-9 | Sin contrato de API | Resuelto (D-7) |
| Mej-10 | Pérdida de dispositivo sin sync | Documentado (Appflow riesgos) |

### ADR-44: Canje de Ganancia por Premio en Stock y Concesiones Discrecionales (2026-12)

- **Contexto:** Los clientes a crédito tienen dos modalidades comerciales para pedidos de 42+ unidades: (1) tarifa crédito normal (`$1.4285/u` → `$60.00` por 42 u) donde conservan su margen (`$24.00`) en efectivo, o (2) tarifa crédito full (`$2.00/u` → `$84.00` por 42 u) para canjear su margen por un premio físico en stock si pagan al 100% dentro de los 15 días de crédito. Adicionalmente, gerencia otorga concesiones discrecionales a ciertos clientes aunque paguen fuera de plazo.
- **Decisión:**
  1. Ampliar precisión de precios unitarios a 4 decimales (`NUMERIC(14,4)` y `roundUnitPrice`) para soportar `$1.4285 × 42 = $60.00` exactos.
  2. Agregar `productos.precio_base_credito_premio`, `pedidos.con_premio`, `pedidos.premio_concesion*`, `clientes.concesion_premio_habitual` y 3 tablas dedicadas (`premios`, `premios_stock_movimientos`, `canjes_premios`) en `0005_prizes_and_concessions.sql` (26 → 29 tablas, 25 colecciones IndexedDB).
  3. Elegibilidad automática evaluada en zona horaria Venezuela (`America/Caracas`, UTC-4): `tipo_venta = 'credito'`, `con_premio = true`, entregado/cerrado, 100% pagado sin saldo condonado, sin descuento ni mora, unidades netas (descontando devoluciones en dinero) `>= unidades_minimas_premio` (42), y último pago `<= fecha_vencimiento`. Cupo: `floor(netUnits / 42)` premios.
  4. Sin recálculo automático al vencer los 15 días: `owner`/`admin` elige entre (a) otorgar concesión auditada (exime condiciones automáticas pero siempre exige 100% pagado) o (b) revertir manualmente `con_premio: true → false` recalculando a `$1.4285/u` y acreditando excedente a `saldo_a_favor_usd` (ADR-39).
  5. Canje en `/pedidos/[id]` con descuento atómico de stock vía trigger `SECURITY DEFINER` (`FOR UPDATE`), sin egresos automáticos en Flujo de Efectivo. `promotor` puede activar `con_premio` y ver estado sin montos USD ni costos de premios.

### ADR-45: Rol Almacén (`almacen`) y Arqueos de Inventario en Vehículos (2026-12)

- **Contexto:** La conciliación física entre salidas de almacén externo y las cargas/retornos registrados en ERP por cada supervisor requería un rol dedicado sin acceso financiero y una tabla auditable de actas de arqueo.
- **Decisión:**
  1. Incorporar el sexto rol `almacen` al enum `user_role` (`0006_warehouse_audits.sql`), elevando el RBAC a 6 roles (`promotor`, `supervisor`, `cobrador`, `almacen`, `admin`, `owner`).
  2. Crear la tabla `arqueos_almacen` (**30 tablas PostgreSQL**, **28 entidades IndexedDB**) en `0006` + `0007_stock_prizes_and_gifts.sql` para registrar arqueos por rango de fechas, unidades despachadas/retornadas/deterioradas, premios por tipo y clasificación de diferencias, con exportación CSV/PDF desde `/stock`.
  3. Otorgar a `almacen` permisos exclusivos de lectura sobre `stock_vehiculo`, `premios` y `canjes_premios`, además de CRUD de arqueos (borrado físico/lógico restringido a `owner`), manteniendo aislamiento total de dinero, cobros y nóminas.

### ADR-46: Endurecimiento Productivo de Base de Datos y Limpieza Operacional (2026-12)

- **Contexto:** Antes del lanzamiento a producción en Supabase (`lrqohmawirjksgtwsfdz`), coexistían tablas/RPCs prototipo heredadas (`demo_clients`, `server_records`, RPCs `0004` sin uso), advertencias de rendimiento RLS (`auth_rls_initplan` y `multiple_permissive_policies`), claves foráneas sin índices y datos de prueba en tablas operativas y Storage.
- **Decisión (`0011_unique_customer_document.sql` + `0012_production_hardening.sql`):**
  1. Imponer índice único parcial en documento de cliente (`cedula_tipo`, `cedula_numero`) para clientes activos (`deleted_at IS NULL`).
  2. Eliminar tablas y funciones prototipo obsoletas, fijar `SET search_path = ''` en funciones trigger y revocar `EXECUTE` directo a roles cliente sobre funciones trigger internas.
  3. Reescribir todas las políticas RLS evaluando `(SELECT auth.uid())` y `(SELECT public.app_current_role())` (eliminando `auth_rls_initplan`) y consolidar políticas permisivas múltiples por rol/acción en todas las tablas.
  4. Añadir 14 índices B-tree cubrientes en FKs de alto tráfico y limpiar completamente registros operativos de prueba y archivos temporales del bucket `evidencias`, conservando únicamente cuentas reales, catálogos geo Venezuela, configuración, cajas en `$0.00`, 1 producto activo y tasas de cambio vigentes.

### ADR-47: Caché Multi-Capa SWR, Warmup Consciente de Rol y Bundles Sin Mocks (2026-12)

- **Contexto:** El provider offline anterior mezclaba mutaciones en estado de `@/data/mocks`, arrastrando el dataset seed de pruebas al bundle cliente en producción, mientras cada cambio de pestaña reconsultaba entidades completas y el Service Worker carecía de reglas diferenciadas por tipo de tráfico.
- **Decisión:**
  1. Extraer `lib/domain/runtime-store.ts` para `Configuracion[]` y `TasaCambio[]` desacoplando `lib/data/mock/state.ts` y modularizando `SupabaseOfflineProvider` (`lib/data/supabase/*`) y los mappers (`lib/sync/mappers/*`).
  2. Configurar alias de Webpack en `next.config.ts` hacia `lib/data/empty-provider.ts` cuando `NEXT_PUBLIC_DATA_MODE=supabase` y regla ESLint `no-restricted-imports` en `eslint.config.mjs` para garantizar 0 bytes de `@/data/mocks` en producción.
  3. Actualizar `MemoryCache` (`lib/data/cache.ts`) con patrón Stale-While-Revalidate (`staleMs`/`ttlMs`, LRU max 150 entradas y deduplicación de revalidaciones en vuelo), `warmUpDataCache(role)` en idle callback según rol, lazy-loading (`next/dynamic`) de paneles/modales pesados y estrategias diferenciadas en Serwist (`app/sw.ts`: `NetworkOnly` para Supabase/Auth/API, `CacheFirst` para `/_next/static/*`, `NetworkFirst` 3s para navegación).

### ADR-48: Auto-Registro desde la App con Confirmación de Correo y Aprobación Administrativa (2026-12)

- **Contexto:** La creación de usuarios dependía exclusivamente del alta manual en `/usuarios` por `owner`/`admin` y entrega externa de contraseñas temporales. Al ser un ERP interno con datos comerciales y financieros, abrir un auto-registro sin control expondría información interna.
- **Decisión (`0013_self_registration_approval.sql`):**
  1. Incorporar `/registro` (ruta pública en `proxy.ts`) con nombre completo, correo electrónico, teléfono y contraseña (con confirmación), utilizando el flujo nativo de Supabase Auth (`signUp` + confirmación por correo en `/auth/callback` + botón de reenvío con cooldown) sin exponer endpoints públicos con `service_role`.
  2. Agregar `estado_registro` (`pendiente` | `aprobado` | `rechazado`, `DEFAULT 'aprobado'`), `motivo_rechazo`, `revisado_por` y `revisado_en` en `public.profiles`, reemplazando en sitio `public.handle_new_auth_user()` para crear cada alta con `role = 'promotor'`, `activo = false`, `estado_registro = 'pendiente'` (ignorando cualquier `role` enviado desde el cliente).
  3. Endurecer `public.app_current_role()` para exigir `activo = true AND estado_registro = 'aprobado'` y restringir todas las políticas `TO authenticated` abiertas (`pedido_detalles`, catálogos, `nominas_adelantos`, `recompensas`, `kpis_diarios`) a `(SELECT public.app_current_role()) IS NOT NULL`.
  4. En `SessionProvider`, validar el perfil antes de ejecutar `ensureActiveUserOfflineScope` para no borrar colas offline de otros operadores en dispositivos compartidos. Mantener `ban_duration: "876000h"` en cuentas rechazadas y `motivo_rechazo` como campo de auditoría interna en `/usuarios`.
  5. Habilitar gestión de solicitudes (`Pendientes` / `Rechazados`) en `/usuarios`, aviso sutil en el Dashboard (`/`) para `owner`/`admin` reutilizando `profiles`, API consolidada (`lib/supabase/require-admin.ts`, `PATCH`/`DELETE /api/admin/users/[id]`) y paridad completa en modo `mock` para pruebas E2E.

---

*Registro creado en Octubre 2026. Toda decisión nueva debe añadirse aquí antes de tocar los documentos pilares.*
