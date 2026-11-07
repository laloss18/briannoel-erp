# Catálogo Maestro de User Journeys, Casos Borde y Roadmap de Implementación

> **Briannoel ERP — PWA Offline-First (Venta de campo en ruta en Venezuela)**  
> **Fuente de Verdad Operativa:** Este documento unifica los flujos de interacción de usuario, la matriz de seguridad y el roadmap de implementación. Complementa las reglas de negocio de [`docs/product/PRD.md`](PRD.md), las especificaciones técnicas de [`docs/architecture/TRD.md`](../architecture/TRD.md) y [`docs/architecture/Backend_Schema.md`](../architecture/Backend_Schema.md), y los acuerdos arquitectónicos de [`docs/decisions/DECISIONES.md`](../decisions/DECISIONES.md).

---

## 1. Mapa General de User Journeys

| ID | User Journey | Actor Primario | Roles Secundarios | Pantallas Clave |
|:---|:-------------|:---------------|:------------------|:----------------|
| **UJ-01** | Captación y Onboarding de Clientes | Promotor | Supervisor, Owner, Admin | `/clientes`, `/clientes/nuevo`, `/clientes/[id]` |
| **UJ-02** | Ciclo de Vida del Pedido (Venta Crédito / Contado) | Promotor / Supervisor | Owner, Admin | `/pedidos`, `/pedidos/nuevo`, `/pedidos/[id]` |
| **UJ-03** | Gestión de Cobranza, Mora y Arqueo de Jornada | Cobrador | Owner, Admin, Supervisor | `/cobros`, `/pedidos/[id]` |
| **UJ-04** | Billetera de Cliente y Cierre Residual de Cuentas | Cobrador / Owner | Admin, Supervisor | `/cobros`, `/pedidos/[id]`, `/clientes/[id]` |
| **UJ-05** | Control de Stock de Vehículo y Logística en Ruta | Supervisor | Owner, Admin | `/stock`, `/pedidos/[id]` |
| **UJ-06** | Seguridad, Restricciones de Visibilidad y Handoffs | Todos los roles | Owner, Admin | `/kpis`, `/pedidos`, `/cobros`, `/mas` |
| **UJ-07** | Gestión y Control de Flujo de Efectivo Multi-Caja | Supervisor / Owner | Admin | `/mas/flujo-efectivo`, `/cobros` |
| **UJ-08** | Cálculo y Liquidación de Nómina Híbrida | Admin / Owner | Todos los colaboradores | `/mas/nominas`, `/mas/perfil` |

---

## 2. Especificación Detallada por User Journey

```
┌────────────────────────────────────────────────────────────────────────┐
│                        CICLO INTEGRAL DE NEGOCIO                       │
│                                                                        │
│  [UJ-01] Captación Cliente  ──▶  [UJ-02] Pedido (Crédito/Contado)      │
│                                              │                         │
│                                              ▼                         │
│  [UJ-05] Stock Vehículo     ◀──  Evaluación y Entrega Física           │
│                                              │                         │
│                                              ▼                         │
│  [UJ-03] Cobranza, Mora & PDF ──▶ [UJ-04] Billetera & Cierre Residual  │
│          (Hoja de Ruta)                      │                         │
│                                              ▼                         │
│  [UJ-07] Flujo de Efectivo  ◀──  Ingresos Conciliados & Egresos Ruta   │
│          (Multi-Caja)                        │                         │
│                                              ▼                         │
│  [UJ-08] Nóminas Híbridas   ──▶  Dispersión y Asientos de Caja         │
│                                                                        │
│           [UJ-06] Gobierna Permisos, Auditoría y Restricciones         │
└────────────────────────────────────────────────────────────────────────┘
```

---

### UJ-01: Captación y Onboarding de Clientes

#### 1. Objetivo y Actores
- **Actor Primario:** `promotor` (en calle)
- **Actores Secundarios:** `supervisor`, `owner`, `admin`
- **Propósito:** Registrar un nuevo comercio o cliente minorista en ruta capturando información legal, ubicación satelital, fotos de respaldo y sugiriendo la zona comercial y cobrador asignado.

#### 2. Precondiciones
- El promotor ha iniciado sesión en la PWA (en línea o con credenciales offline en caché).
- Posee permisos de creación en la tabla `clientes`.

#### 3. Flujo Principal (Happy Path)
1. **Disparador:** El promotor presiona el botón principal *"Nuevo Cliente"* (`+`) en `/clientes`.
2. **Entrada de Datos:**
   - Selecciona tipo de documento (`V`, `E`, `J`, `P`) e introduce número de cédula/RIF y nombre completo o razón social.
   - Introduce número de teléfono y dirección comercial detallada.
   - Selecciona la **Zona** comercial asignada.
3. **Geolocalización Automática:**
   - La aplicación solicita acceso al GPS del dispositivo y obtiene latitud y longitud precisas.
   - La UI marca la pastilla visual: `GPS Automático` en verde (`ubicacion_fuente = 'gps'`).
4. **Captura Fotográfica (Opcional):**
   - El promotor adjunta fotos opcionales: fachada del negocio, documento de identidad o rostro del cliente.
5. **Confirmación y Guardado:**
   - Presiona *"Guardar Cliente"*.
   - El sistema genera un UUID v4 local, persiste en IndexedDB/estado global, y redirige a la lista `/clientes` mostrando notificación toast: *"Cliente registrado exitosamente"*.
   - El cliente aparece con estado `Activo` y saldo a favor `$0.00`.

#### 4. Casos Borde y Escenarios Críticos (Edge Cases)
- **CB-01.1: Falla o Rechazo de GPS (Override Manual):**
  - *Condición:* El dispositivo no tiene señal GPS, está en sótano o el usuario deniega permisos de ubicación.
  - *Comportamiento UI:* La aplicación no bloquea el flujo; muestra una advertencia en amarillo *"No se pudo obtener señal satelital"* y activa el conmutador de entrada manual (`ubicacion_fuente = 'manual'`).
  - *Validación:* Permite ingresar latitud/longitud manual o un punto de referencia sin detener el alta del cliente.
- **CB-01.2: Validación de Teléfono y Cédula Venezolana:**
  - *Condición:* El usuario intenta ingresar un teléfono incompleto (menos de 10 dígitos) o caracteres no numéricos en cédula.
  - *Comportamiento UI:* Validación reactiva en formulario con bordes en rojo, mensaje accesible `"Ingrese un número telefónico válido"` y botón de guardar deshabilitado.
- **CB-01.3: Detección e Inactivación Automática a 7 días sin pedidos:**
  - *Condición:* Cliente registrado que cumple 7 días corridos sin generar pedidos (ADR-13).
  - *Comportamiento UI:* El badge de estado en la tarjeta del cliente cambia de `Activo` (verde) a `Inactivo` (gris/ámbar). Se ofrece el botón de acción rápida *"Reactivar con Pedido"*.

---

### UJ-02: Ciclo de Vida del Pedido (Venta Crédito / Contado)

#### 1. Objetivo y Actores
- **Actores:** `promotor` (captación), `supervisor` (evaluación y entrega), `owner`/`admin` (aprobación global).
- **Propósito:** Captar una orden de venta de galletas "Trigo de Oro 90g", evaluar la solvencia crediticia del cliente, despachar la mercadería desde el vehículo asignado y actualizar los estados del pedido.

#### 2. Precondiciones
- El cliente debe existir en el sistema.
- Precios vigentes configurados en el catálogo (crédito y contado).

#### 3. Flujo Principal (Happy Path)
1. **Captación de Pedido:**
   - El promotor accede a `/pedidos/nuevo` y selecciona el cliente.
   - Selecciona el tipo de venta: `credito` o `contado`.
   - La UI autocompleta el precio unitario base según la modalidad, permitiendo ajuste manual autorizado.
   - Introduce la cantidad de bultos/cajas. La UI calcula subtotal, descuento manual (si aplica) e IVA incluido según ADR-26.
   - El pedido se guarda en estado `captado` con deuda `pendiente`.
2. **Evaluación de Supervisor:**
   - El supervisor entra a `/pedidos`, identifica el pedido en la pestaña *"Por Evaluar"*.
   - Revisa historial del cliente y presiona *"Aprobar Pedido"*.
   - El pedido transiciona a estado `evaluado`.
3. **Despacho y Entrega Física:**
   - Al llegar al comercio, el supervisor selecciona el vehículo de despacho y presiona *"Confirmar Entrega"*.
   - El sistema descuenta las unidades del inventario del vehículo (`stock_vehiculo`), genera la traza en `pedidos_historial` y el pedido transiciona a estado `entregado`.

#### 4. Casos Borde y Escenarios Críticos (Edge Cases)
- **CB-02.1: Rechazo de Pedido por Supervisor:**
  - *Condición:* El cliente tiene facturas vencidas o riesgo crediticio.
  - *Comportamiento UI:* Al presionar *"Rechazar"*, la interfaz abre modal exigiendo seleccionar un `motivo_rechazo` (mora previa, sobregiro, local cerrado). El pedido cambia a `rechazado`, se deshabilitan las acciones de despacho y se notifica al captador.
- **CB-02.2: Venta a Contado y Conversión a Crédito a los 3 días (ADR-30):**
  - *Condición:* Pedido registrado como `contado`.
  - *Regla de Negocio:* El cliente dispone de 3 días de gracia para saldar.
  - *Comportamiento UI:* Si pasados los 3 días no se registra pago total, el sistema convierte automáticamente el tipo de venta a `credito` (`tipo_venta_original = 'contado'`), fijando la fecha de vencimiento a 15 días continuos desde la fecha de entrega original. La UI muestra la insignia *"Convertido a Crédito (3d)"*.
- **CB-02.3: Superación del Límite de Crédito:**
  - *Condición:* Un pedido a crédito supera el `limite_credito` del cliente.
  - *Comportamiento UI:* Banner visual de advertencia con badge rojo: *"Límite de crédito excedido ($X sobre $Y)"*. El promotor no puede aprobarlo directamente; requiere que un `supervisor` u `owner` autorice la excepción.

---

### UJ-03: Gestión de Cobranza, Mora y Arqueo de Jornada

#### 1. Objetivo y Actores
- **Actor Primario:** `cobrador` (en ruta de cobro)
- **Actores Secundarios:** `owner`, `admin` (arqueo y verificación), `supervisor`
- **Propósito:** Registrar abonos en divisas o moneda local a pedidos con saldo pendiente, aplicar recargos por mora en mora prolongada, y conciliar la caja diaria al cierre de jornada.

#### 2. Precondiciones
- Existen pedidos en estado `entregado` con saldo pendiente de pago.

#### 3. Flujo Principal (Happy Path)
1. **Ruta de Cobro:**
   - El cobrador ingresa a `/cobros` o al detalle de un pedido `/pedidos/[id]`.
   - Visualiza únicamente sus pedidos asignados con cobro pendiente o vencido (ADR-25).
2. **Registro de Cobro:**
   - Presiona *"Registrar Cobro"*.
   - Selecciona método de pago: `efectivo_usd`, `efectivo_bs`, `pago_movil`, `transferencia`, `zelle` o `binance`.
   - Si es en Bs, ingresa monto y la UI computa el equivalente en USD según la tasa del día visible.
   - Introduce número de referencia (opcional en efectivo, requerido en electrónico).
   - Presiona *"Asentar Cobro"*.
3. **Actualización de Saldos:**
   - Si el monto es parcial: el pedido queda en deuda `pagando`.
   - Si el monto cubre el 100%: el pedido pasa a estado `cerrado` y deuda `pagado`.
4. **Arqueo y Cierre de Jornada (ADR-37):**
   - Al finalizar el día, el `owner` o `admin` entra a `/cobros`, abre el panel *"Arqueo de Jornada"* y visualiza el desglose exacto por método de pago.
   - Activa el modo de selección masiva, marca los cobros confirmados en banco o caja física y presiona *"Verificar Seleccionados"*.
5. **Exportación de Hoja de Ruta / PDF de Cartera de Cobro (ADR-41):**
   - Antes de iniciar la jornada de campo (o en cualquier parada sin señal), el cobrador o supervisor presiona el botón *"Hoja de Ruta PDF"* en la barra de herramientas de `/cobros`.
   - Selecciona los filtros deseados (su cartera personal o toda la zona asignada).
   - El sistema compila y abre instantáneamente en el cliente una vista imprimible y descargable en PDF con los comercios ordenados por parada, sus direcciones completas, teléfonos de contacto, saldo adeudado en USD y Bs a la tasa del día, y casillas en blanco para registrar a mano el monto cobrado, banco, referencia y firma del cliente.

#### 4. Casos Borde y Escenarios Críticos (Edge Cases)
- **CB-03.1: Aplicación de Recargo por Mora 16% a los 15 días (ADR-18):**
  - *Condición:* Un pedido a crédito cumple 15 días continuos en estado de deuda `vencido`.
  - *Regla de Negocio:* Se calcula un recargo único del 16% sobre el monto total sin recargo:
    $$\text{recargo\_mora\_usd} = \text{monto\_total\_usd} \times 0.16$$
  - *Comportamiento UI:* La tarjeta del pedido muestra una etiqueta destacada en rojo *"Mora 16% aplicada (+ $X.XX USD)"* y el saldo a cobrar se actualiza automáticamente.
- **CB-03.2: Edición y Soft-Delete Auditado Exclusivo Owner/Admin (ADR-24, ADR-27):**
  - *Condición:* Un cobro fue registrado con error de tipeo en monto o referencia.
  - *Regla de Seguridad:* Los roles `cobrador`, `promotor` y `supervisor` tienen bloqueada la edición. Solo `owner` o `admin` pueden editar o anular.
  - *Comportamiento UI:* Al editar, el sistema registra `editado_por` y fecha, e invalida cualquier verificación previa. Al hacer soft-delete (`deleted_at`), el saldo del pedido se recalculada de inmediato hacia arriba, regresando a `pagando` o `pendiente`.
- **CB-03.3: Múltiples Monedas y Tasa de Cambio Incompleta:**
  - *Condición:* Cobro en Bs con tasa no configurada o nula.
  - *Comportamiento UI:* El selector de Bs bloquea el botón de envío y alerta: *"Tasa del día requerida para convertir a USD"*.
- **CB-03.4: Generación de PDF en Modo Avión / Sin Conexión (ADR-41):**
  - *Condición:* El dispositivo no dispone de conexión celular ni Wi-Fi al momento de exportar la cartera.
  - *Regla Técnica:* El motor de generación lee directamente el snapshot local almacenado en IndexedDB (`synced.pedidos` y `synced.clientes`), compilando el documento PDF sin emitir ninguna solicitud HTTP a la red.
  - *Comportamiento UI:* La descarga o ventana de impresión nativa del sistema operativo se abre de inmediato sin mostrar errores de red.

---

### UJ-04: Billetera de Cliente y Cierre Residual de Cuentas

#### 1. Objetivo y Actores
- **Actores:** `cobrador`, `owner`, `admin`, `supervisor`
- **Propósito:** Manejar cobros que superan el saldo del pedido acreditando el excedente a favor del cliente (ADR-39) y posibilitar el cierre manual de pedidos con saldos insignificantes por redondeo (ADR-38).

#### 2. Precondiciones
- Pedido con saldo pendiente menor a la cantidad recibida, o saldo residual menor a $1.00 USD.

#### 3. Flujo Principal A: Sobrepago a Billetera (ADR-39)
1. **Cobro Mayor al Saldo:**
   - Un pedido tiene saldo pendiente de `$45.00 USD`.
   - El cliente abona `$50.00 USD` (por ejemplo, billete indivisible o pago móvil redondo).
2. **Procesamiento:**
   - El sistema imputa `$45.00 USD` al pedido, transicionándolo a `cerrado` / `pagado`.
   - El excedente de `$5.00 USD` se abona automáticamente a `clientes.saldo_a_favor_usd`.
3. **Feedback UI:**
   - La alerta de confirmación indica: *"Pedido pagado en su totalidad. Se acreditaron $5.00 USD a la billetera del cliente"*.
   - En la ficha del cliente y en los futuros formularios de cobro se despliega la pastilla *"Saldo a Favor: $5.00 USD"*.
4. **Compensación / Amortización Futura:**
   - En el siguiente pedido del cliente, se habilita la opción de pago *"Aplicar Saldo a Favor"* para descontar total o parcialmente la deuda.

#### 4. Flujo Principal B: Cierre Manual Residual (ADR-38)
1. **Diferencia por Redondeo:**
   - Un pedido queda con saldo pendiente residual de `$0.35 USD` tras fluctuaciones de cambio en Bs.
2. **Acción de Cierre:**
   - El `owner` o `admin` abre el menú contextual del pedido y presiona *"Cerrar Saldo Residual"*.
   - El sistema valida que $\text{saldo\_pendiente} < \$1.00\text{ USD}$, registra un movimiento de ajuste y cambia el pedido a `cerrado`.

#### 5. Casos Borde y Escenarios Críticos (Edge Cases)
- **CB-04.1: Intento de Cierre Manual con Deuda $\ge \$1.00\text{ USD}$:**
  - *Condición:* Un usuario intenta forzar el cierre residual de un pedido que aún adeuda `$5.00 USD` o `$1.00 USD`.
  - *Comportamiento UI:* El botón de cierre residual permanece deshabilitado o, si se invoca la acción, la UI muestra un modal de error estricto: *"No se puede cerrar manualmente: el saldo pendiente ($X.XX) supera el umbral residual máximo permitido de $1.00 USD"*.
- **CB-04.2: Intento de Aplicar Más Saldo a Favor del Disponible:**
  - *Condición:* El cliente tiene `$3.00 USD` en saldo a favor y se intenta aplicar `$5.00 USD`.
  - *Comportamiento UI:* El input limita automáticamente el valor al tope disponible (`max = cliente.saldo_a_favor_usd`).
- **CB-04.3: Devolución de Saldo a Favor en Efectivo:**
  - *Condición:* El comerciante solicita la entrega en físico de su excedente en billetera.
  - *Regla de Seguridad:* Facultad restringida a `owner` o `admin` mediante comprobante de egreso auditado.

---

### UJ-05: Control de Stock de Vehículo y Logística en Ruta

#### 1. Objetivo y Actores
- **Actor Primario:** `supervisor` (custodio de ruta)
- **Actores Secundarios:** `owner`, `admin`
- **Propósito:** Controlar el inventario físico móvil de bultos/cajas en los vehículos de reparto para evitar discrepancias entre lo facturado y lo despachado.

#### 2. Precondiciones
- Vehículo registrado con stock inicial o recargado en almacén central.

#### 3. Flujo Principal (Happy Path)
1. **Recarga de Inventario:**
   - El supervisor accede a `/stock`, presiona *"Registrar Movimiento"*, selecciona tipo `carga` e ingresa la cantidad de bultos recibidos del almacén.
   - El inventario disponible en vehículo aumenta de forma inmediata.
2. **Entrega de Mercadería:**
   - Al confirmar la entrega de un pedido de 10 bultos en `/pedidos/[id]`, el sistema deduce automáticamente 10 unidades del vehículo (`tipo = 'entrega'`).
3. **Inspección de Inventario:**
   - La pantalla `/stock` refleja el balance en tiempo real: Cargas, Entregas, Devoluciones y Stock Actual Disponible.

#### 4. Casos Borde y Escenarios Críticos (Edge Cases)
- **CB-05.1: Stock Insuficiente para Entrega:**
  - *Condición:* El vehículo tiene 3 bultos disponibles y se intenta confirmar la entrega de un pedido de 5 bultos.
  - *Comportamiento UI:* La acción de entrega se bloquea con aviso en rojo: *"Stock insuficiente en vehículo (Disponible: 3, Requerido: 5). Recargue el vehículo antes de entregar"*.
- **CB-05.2: Devolución Parcial por Daño o Rechazo:**
  - *Condición:* Un cliente recibe solo 8 de los 10 bultos por empaque roto.
  - *Comportamiento UI:* El supervisor registra una devolución parcial indicando motivo `dano` o `rechazo`. Las 2 unidades reingresan al stock del vehículo o merma, y el pedido ajusta su total a 8 unidades (ADR-17, D-4).
- **CB-05.3: Transferencia entre Vehículos en Ruta:**
  - *Condición:* Dos supervisores se encuentran en ruta para traspasar mercadería.
  - *Comportamiento UI:* Registro de movimiento tipo `transferencia` con origen y destino explícito.

---

### UJ-06: Matriz de Seguridad, Restricciones y Handoffs por Rol

#### 1. Objetivo y Reglas Generales
Garantizar el principio de menor privilegio y la confidencialidad financiera de la empresa, evitando fraudes o fugas de información sensible entre el personal de campo.

#### 2. Matriz de Permisos y Visibilidad de Interfaz

| Elemento / Capacidad UI | Promotor | Cobrador | Supervisor | Admin | Owner |
|:---|:---:|:---:|:---:|:---:|:---:|
| **Crear Cliente** | ✅ | ❌ | ✅ | ✅ | ✅ |
| **Crear Pedido** | ✅ | ❌ | ✅ | ✅ | ✅ |
| **Aprobar / Evaluar Pedido** | ❌ | ❌ | ✅ | ✅ | ✅ |
| **Entregar Pedido / Stock** | ❌ | ❌ | ✅ | ✅ | ✅ |
| **Ver Montos de Cobro y Totales Recaudados** | ❌ *(Oculto)* | ✅ *(Solo suyos)* | ✅ | ✅ | ✅ |
| **Ver Estado de Deuda** | ✅ *(Badge sin \$)* | ✅ | ✅ | ✅ | ✅ |
| **Registrar Cobros** | ❌ | ✅ | ✅ | ✅ | ✅ |
| **Editar o Anular Cobros Asentados** | ❌ | ❌ | ❌ | ✅ *(Auditado)* | ✅ *(Auditado)* |
| **Cierre Manual Residual (< $1.00)** | ❌ | ❌ | ❌ | ✅ | ✅ |
| **Verificar Arqueo de Caja / Lotes** | ❌ | ❌ | ❌ | ✅ | ✅ |
| **Acceso a Tablero de KPIs Financieros** | ❌ | ❌ | ❌ | ✅ | ✅ |

#### 3. Casos Borde y Escenarios Críticos de Seguridad (Edge Cases)
- **CB-06.1: Intento de Promotor de Acceder a Datos de Cobro:**
  - *Condición:* Un promotor navega a `/cobros` o examina el listado de pedidos.
  - *Comportamiento UI:* `/cobros` muestra pantalla de acceso restringido con mensaje explicativo; en el listado de pedidos, las columnas de montos y totales son sustituidas por etiquetas de estado (`Pendiente`, `Al día`, `Vencido`) sin revelar cifras monetarias.
- **CB-06.2: Aislamiento de Cartera del Cobrador (ADR-25):**
  - *Condición:* Un cobrador consulta la pestaña de cobros o pedidos.
  - *Comportamiento UI:* Solo se listan aquellos pedidos donde `cobrador_asignado_id` coincide con su usuario. No puede ver cobranzas asignadas a otros cobradores ni pedidos sin mora asignada.
- **CB-06.3: Intento de Edición de Cobro Verificado:**
  - *Condición:* Un cobrador o supervisor intenta modificar una cobranza que ya fue conciliada.
  - *Comportamiento UI:* Los botones de edición y eliminación no están presentes para estos roles. Para `owner`/`admin`, la edición exige confirmación de auditoría e invalida automáticamente el estado `verificado = false` (ADR-24).

---

### UJ-07: Gestión y Control de Flujo de Efectivo Multi-Caja (ADR-42)

#### 1. Objetivo y Actores
- **Actor Primario:** `supervisor` (reporte de gastos de combustible y viáticos en ruta), `owner` y `admin` (tesorería central, arqueo, traspasos y aprobación).
- **Actores Secundarios:** `cobrador`
- **Pantallas Clave:** `/mas/flujo-efectivo`, `/cobros`
- **Propósito:** Registrar ingresos y egresos operativos, clasificar movimientos en cuentas y cajas segregadas (USD, Bs, Bancos, Cuentas Digitales), auditar gastos de ruta y garantizar el balance en tiempo real de tesorería.

#### 2. Precondiciones
- Cajas y cuentas configuradas en el catálogo `cajas_cuentas`.
- El supervisor cuenta con comprobante o ticket del gasto incurrido en ruta.

#### 3. Flujo Principal (Happy Path)
1. **Ingreso Automático por Cobranza:**
   - Los cobros registrados y verificados en `/cobros` alimentan automáticamente los saldos de la caja correspondiente según el método de pago (`efectivo_usd`, `efectivo_bs`, `pago_movil`, etc.).
2. **Reporte de Egreso Operativo en Ruta:**
   - El supervisor en ruta accede a `/mas/flujo-efectivo` (o acceso directo de 1-tap en el Home) y pulsa *"Registrar Gasto"*.
   - Selecciona la categoría (`combustible`, `viaticos`, `mantenimiento`, `flete`), la caja de donde salieron los fondos (`Caja Efectivo USD` o `Bs`), ingresa el monto, número de factura y adjunta una fotografía del comprobante.
   - El gasto queda registrado en estado `pendiente_aprobacion`.
3. **Auditoría y Aprobación Central:**
   - El `owner` o `admin` revisa en su panel la lista de gastos pendientes de ruta.
   - Inspecciona la fotografía del comprobante y presiona *"Aprobar Egreso"*.
   - El saldo de la caja se reduce oficialmente y se integra al arqueo general.
4. **Traspasos Entre Cajas y Conciliación Bancaria:**
   - La dirección registra traspasos de fondos (ej. depósito de efectivo recaudado hacia banco mercantil o retiro a bóveda).
   - El saldo consolidado en USD y bolívares refleja la posición exacta de liquidez de la empresa.

#### 4. Casos Borde y Escenarios Críticos (Edge Cases)
- **CB-07.1: Saldo Insuficiente en Caja de Ruta al Reportar Egreso:**
  - *Condición:* Un supervisor intenta reportar un gasto por \$40.00 USD cuando la caja de efectivo de su ruta solo tiene \$25.00 USD registrados en recaudación.
  - *Comportamiento UI:* El sistema emite advertencia de descuadre de caja pero permite registrar el gasto en `pendiente_aprobacion`, alertando a la administración sobre posible financiamiento personal del supervisor para su posterior reintegro.
- **CB-07.2: Rechazo de Comprobante Ilegible o No Autorizado:**
  - *Condición:* Un ticket de combustible resulta ilegible o el gasto no corresponde a la ruta.
  - *Comportamiento UI:* El `owner` presiona *"Rechazar Gasto"*, debiendo ingresar un motivo obligatorio. El supervisor recibe la notificación y el saldo de la caja permanece intacto.
- **CB-07.3: Pago de Gasto de Ruta en Bolívares con Tasa del Día:**
  - *Condición:* El gasto de combustible se pagó en bolívares en efectivo o por pago móvil personal.
  - *Comportamiento UI:* El formulario solicita el monto en Bs y convierte automáticamente a USD referencial utilizando la tasa oficial vigente, registrando ambas magnitudes para cuadre contable.

---

### UJ-08: Cálculo y Liquidación de Nómina Híbrida (ADR-43)

#### 1. Objetivo y Actores
- **Actor Primario:** `admin`, `owner`
- **Actores Secundarios:** `promotor`, `cobrador`, `supervisor`
- **Pantallas Clave:** `/mas/nominas`, `/mas/perfil`
- **Propósito:** Liquidar compensaciones periódicas (semanales o quincenales) integrando salario base, comisiones automáticas por pedidos entregados y cobranzas verificadas, descontar anticipos y dispersar los pagos contra el flujo de caja.

#### 2. Precondiciones
- Ciclo de nómina creado en estado `borrador` para el rango de fechas evaluado.
- Existen pedidos en estado `entregado` y cobros en estado `verificado` imputados a los colaboradores del equipo.

#### 3. Flujo Principal (Happy Path)
1. **Apertura de Ciclo de Nómina:**
   - El administrador entra a `/mas/nominas` y presiona *"Nuevo Período de Nómina"*.
   - Selecciona la periodicidad (`semanal` o `quincenal`) y las fechas de corte (ej. 01 al 15 del mes).
2. **Cálculo Automático de Comisiones e Incentivos:**
   - Al pulsar *"Calcular Liquidación"*, el motor de nóminas analiza la base de datos:
     - Para cada `promotor`: suma el salario base acordado más la comisión fija por cada paquete/bulto entregado en pedidos originados por él.
     - Para cada `cobrador`: suma el salario base más la bonificación de recaudación BPP y porcentaje sobre cobros verificados.
     - Para cada `supervisor`: calcula su asignación de ruta y bono de supervisión logística.
3. **Deducción de Adelantos y Préstamos:**
   - El sistema consulta los registros de `nominas_adelantos` aprobados durante el período y los deduce automáticamente de la columna de retenciones del colaborador.
4. **Aprobación y Dispersión Contra Flujo de Caja:**
   - El `owner` examina el resumen consolidado de la nómina y presiona *"Aprobar y Pagar Nómina"*.
   - Selecciona la caja pagadora (`Caja Efectivo USD`, `Bancos Nacionales Bs`, etc.).
   - El sistema crea de forma automática los egresos en `flujo_caja_movimientos` bajo la categoría `nomina`, cambia el estado del período a `pagada` y genera los recibos digitales individuales.
5. **Consulta de Recibo Digital por el Colaborador:**
   - Cada empleado accede a su sección `/mas/perfil` y visualiza su recibo con el desglose exacto (base, comisiones detalladas por pedido/cobro, adelantos descontados y neto cobrado).

#### 4. Casos Borde y Escenarios Críticos (Edge Cases)
- **CB-08.1: Adelantos que Superan la Compensación Devengada:**
  - *Condición:* Un colaborador solicitó adelantos por \$150.00 USD pero su total devengado en el ciclo (base + comisiones) fue de \$120.00 USD.
  - *Comportamiento UI:* El sistema no permite generar neto negativo. Descuenta \$120.00 USD en la nómina actual, deja el neto en \$0.00 USD y difiere el saldo remanente de \$30.00 USD como adelanto pendiente para el siguiente ciclo.
- **CB-08.2: Dispersión Mixta o Pago en Bolívares:**
  - *Condición:* Parte de la nómina se liquida en dólares en efectivo y otra por transferencia bancaria en bolívares.
  - *Comportamiento UI:* El modal de pago permite desglosar qué colaboradores cobran en USD y cuáles en Bs, congelando la tasa oficial al momento del pago para el registro del egreso bancario.
- **CB-08.3: Pedido Devuelto Tras Haberse Pagado la Comisión:**
  - *Condición:* Un pedido devuelto totalmente por el cliente tras el cierre y pago de la nómina del promotor.
  - *Regla de Negocio:* El monto pagado en exceso se registra como deducción por ajuste comercial en el detalle del siguiente ciclo de nómina del colaborador.

---

## 3. Guía de Ejecución de Pruebas E2E (Playwright)

Para validar cada User Journey y sus casos borde de manera automática, el repositorio implementa las suites modulares bajo `e2e/journeys/`:

1. `01-captacion-clientes.spec.ts` ➔ Valida UJ-01, CB-01.1 (GPS override), CB-01.2 (validaciones).
2. `02-gestion-pedidos.spec.ts` ➔ Valida UJ-02, CB-02.1 (rechazo con motivo), CB-02.2 (contado 3d -> crédito).
3. `03-cobros-billetera.spec.ts` ➔ Valida UJ-03, UJ-04, CB-03.1 (mora 16%), CB-04.1 (sobrepago billetera), CB-04.2 (cierre residual <$1 vs >=$1), ADR-37 (arqueo y verificación masiva).
4. `04-stock-vehiculo.spec.ts` ➔ Valida UJ-05, CB-05.1 (stock insuficiente), CB-05.2 (devolución y ajuste).
5. `05-roles-seguridad-permisos.spec.ts` ➔ Valida UJ-06, CB-06.1 (ocultamiento a promotor), CB-06.2 (cartera cobrador), CB-06.3 (auditoría owner/admin).

### Comando de Ejecución
```bash
npx playwright test e2e/journeys/
```

---

## 4. Fases del Proyecto y Roadmap de Implementación

### Fase 1 — MVP (8 semanas)
| Semana | Hito | Entregable |
|:-------|:-----|:-----------|
| 1-2 | Auth + Roles | Supabase Auth (JWT), tabla `profiles`, roles |
| 1-3 | PWA base + offline | Serwist, manifest, IndexedDB (`pending`/`synced`/`blobs`) |
| 2-4 | Captación de clientes | `clientes`, fotos opcionales, geolocalización con override manual, zonas |
| 3-5 | Gestión de pedidos | `pedidos` (venta, cantidad variable), evaluación (aprueba/rechaza), entrega |
| 4-6 | Stock de vehículo | `stock_vehiculo` (carga/entrega/devolución/ajuste/transferencia) |
| 5-7 | Cobros y cobro de deudas | `cobros` append-only (edición/borrado lógico dueño/admin auditada), múltiples métodos, USD normalizado, cierre |
| 6-8 | Sync automático + KPIs básicos | `POST /v1/sync` (LWW+409), triggers + Realtime |
| 8 | Testing + Deployment | E2E con simulación offline, CI/CD |

### Fase 2 — Mejoras (6 semanas)
| Semana | Hito | Entregable |
|:-------|:-----|:-----------|
| 1-2 | Visitas programadas | `visitas_programadas` (cobro/cambio/devolución), recordatorios |
| 1-3 | Recompensas / Tabuladores | `recompensas` (puntos por desempeño) |
| 2-3 | Nóminas | `nominas` (generación y pago) |
| 3-4 | KPIs avanzados | Cartera vencida, eficiencia de ruta, devoluciones, **índice de recaudación por cohortes (BPP)** con modos base/total y dimensión cobrador/supervisor (ADR-31, ADR-32) |
| 5-6 | Notificaciones push | Web Push (cobro, entrega, alertas de deuda) |
| 5-6 | Exportación de rutas | Listado de paradas con pluscode/geolocalización para Optiroute |

### Fase 3 — Complejidad (4 semanas)
| Semana | Hito | Entregable |
|:-------|:-----|:-----------|
| 1-2 | Facturación digital | PDF de facturas, envío por WhatsApp (share sheet) |
| 3-4 | Integración SENIAT (futuro) | API de facturación electrónica |

### Fase 4 — Salida y Exportación (Opcional)
| Semana | Hito | Entregable |
|:-------|:-----|:-----------|
| 1-2 | Backup y exportación | Backup periódico del DB y API REST para migración externa |
| 3-4 | Dashboard ejecutivo | KPIs de alto nivel para dueño |

### Mapa de Fases (High-Level)

```
┌─────────────┐    ┌─────────────┐    ┌─────────────┐    ┌─────────────┐
│  Fase 1     │───▶│  Fase 2     │───▶│  Fase 3     │───▶│  Fase 4     │
│  MVP        │    │  Mejoras    │    │  Complejidad│    │  Opcional   │
│  - Captación│    │  - Visitas  │    │  - Facturación│  │  - Backup    │
│  - Pedidos  │    │  - KPIs adv │    │  - SENIAT   │    │  - Dashboard │
│  - Cobros   │    │  - Push     │    │             │    │  - Export    │
│  - Sync     │    │  - Recomp.  │    │             │    │              │
│  - Stock    │    │  - Nóminas  │    │             │    │              │
└─────────────┘    └─────────────┘    └─────────────┘    └─────────────┘
```

### Personas y Perfiles Operativos

| Persona | Rol | Necesidades Principales |
|:--------|:----|:------------------------|
| **Promotor** | Vendedor de campo | Capturar clientes, registrar pedidos (no entrega mercadería) |
| **Supervisor** | Gerente de zona | Evaluar pedidos, entregar mercadería, gestionar cobros, stock y asignación de cartera |
| **Cobrador** | Recogedor de cobros | Registrar cobros de su cartera, gestionar deudas vencidas, procesar devoluciones |
| **Administrador** | Backoffice | Gestionar usuarios, asignaciones, reportes financieros, nóminas |
| **Dueño del Proyecto** | Administrador | Supervisar todo, KPIs financieros, configurar recompensas y parámetros |

### Métricas de Éxito por Fase

| Fase | KPI Principal | Meta |
|:-----|:--------------|:-----|
| Fase 1 | Clientes capturados/día | ≥ 5 clientes/día |
| Fase 1 | Pedidos registrados | 100% de pedidos capturados |
| Fase 1 | Tasa de cobro exitoso | ≥ 90% |
| Fase 2 | Tiempo de sincronización offline→online | < 10 segundos |
| Fase 2 | Tasa de devoluciones | < 10% (control de calidad) |

### Herramientas y Tecnologías

- **Frontend:** Next.js 16.4.3 + React 19.3.1 + TypeScript + PWA (Serwist)
- **Backend:** Node.js 20.x + Express + Supabase (PostgreSQL + Auth + Storage)
- **Autenticación:** Supabase Auth (JWT + Refresh Tokens)
- **Sincronización:** IndexedDB + Service Workers + Auto-sync (LWW + 409)
- **Notificaciones:** Push notifications (Web Push, Fase 2); badge in-app en Fase 1
- **Jobs:** pg_cron (vencidos, conversión contado→crédito, recargo único, inactivación, KPIs/BPP)
- **Hosting:** Vercel / Netlify (frontend) + Node.js/Express (Render/Railway/Fly.io) + Supabase (BD/Auth/Storage)
- **Testing:** Vitest + Playwright (offline simulation)

### Riesgos y Mitigaciones Operativas

| Riesgo | Probabilidad | Impacto | Mitigación |
|:-------|:------------:|:-------:|:-----------|
| Fallo de sincronización offline | Media | Alto | LWW (`version`) + 409 con ganador + reintentos con backoff |
| Conflictos de datos en offline | Baja | Medio | `version` primario (`updated_at` solo desempate) + RLS |
| Pérdida de pagos por política LWW | Baja | Alto | `cobros` append-only salvo edición/borrado lógico dueño/admin auditado (ADR-24, ADR-27) |
| Cortes eléctricos/de red prolongados | Alta | Medio | Operación local sin token válido; refresh silencioso al reconectar (ADR-05) |
| Privacidad de PII (fotos) | Media | Alto | Cifrado en reposo + RLS en Storage + URLs firmadas + consentimiento obligatorio |
| Pérdida de dispositivo antes del sync | Baja | Alto | Cifrado en reposo, sync frecuente, backups (Fase 4) |
| Escalabilidad de la base de datos | Baja | Medio | Supabase escalable + indexación (ver `Backend_Schema.md`) |
