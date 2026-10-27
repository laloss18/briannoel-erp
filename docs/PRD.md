---
title: PRD — Documento de Requisitos de Producto y Lógica de Negocio Canónica
product: Briannoel ERP — Venta de Campo en Ruta
status: Approved / Canonical Business Truth
version: 2.0
last_updated: 2026-10-26
owner: Project Owner & Product Management
domain: Pure Business Logic & Domain Specifications
references:
  - docs/DECISIONES.md (ADR-01 a ADR-36)
  - docs/Backend_Schema.md (Esquema y Seguridad)
  - docs/TRD.md (Arquitectura Técnica)
---

# PRD — ERP de Venta de Campo en Ruta (Briannoel)

## 1. Resumen Ejecutivo y Visión de Negocio

### 1.1 Contexto y Propósito del Producto
**Briannoel ERP** es una plataforma operativa diseñada para optimizar, gobernar y blindar la venta de campo en ruta de consumo masivo en Venezuela. El modelo operativo combina la venta al contado y a crédito de alta rotación en sectores comerciales y detallistas (bodegas, abastos, panaderías, quioscos y supermercados).

Debido a las particularidades socioeconómicas del entorno operativo (alta volatilidad cambiaria, coexistencia del Bolívar [VES] y el Dólar Estadounidense [USD], intermitencia severa en redes móviles y cortes eléctricos prolongados), el sistema prioriza la **autonomía operativa offline en ruta**, la **autoridad centralizada del cálculo financiero** y una **estricta delimitación de responsabilidades y visibilidad por rol**.

### 1.2 Declaración de Problema y Oportunidad
* **Fuga de cobranza y retrasos en liquidación:** Históricamente, la cobranza en calle dependía de libretas físicas, mensajes informales y reportes al final del día, provocando desajustes en saldos de clientes, pagos no imputados y riesgo de cobros no liquidados.
* **Incentivos perversos de crédito:** La falta de reglas sistemáticas permitía solicitar pedidos con descuento de contado sin saldarlos a tiempo, eludiendo el costo financiero de la mora.
* **Confusión contable por descalce cambiario:** Cobros mixtos en divisas y moneda local sin trazabilidad exacta de la tasa de cambio aplicada en el instante de la transacción generaban discrepancias en el arqueo.
* **Solución:** Una fuente única de verdad con reglas deterministas para el cálculo de deuda, conversión de condiciones de pago, recargos de mora calibrados en 3 etapas, control de inventario rodante en consignación y trazabilidad total de cobros con anti-duplicados y auditoría de edición.

### 1.3 Principios Inviolables de Dominio (Invariantes de Negocio)
1. **USD como Moneda Referencial Única:** Todos los precios, saldos de deuda, agregados de KPIs y límites de crédito se almacenan y gobiernan en Dólares Estadounidenses (USD). El Bolívar (VES) opera como medio de pago liquidable a la tasa pactada en la transacción.
2. **Autoridad Absoluta del Servidor en Dinero:** Ningún cliente o dispositivo móvil puede dictar saldos pendientes, montos de IVA ni recargos por mora. El cliente emite intenciones de negocio (cantidad, descuento solicitado, abono); el motor de negocio computa y ratifica los valores finales.
3. **Segregación Estricta de Funciones y Protección de Datos:** El personal de captación de ventas (Promotores) tiene **prohibición total** de visualizar montos monetarios, deudas en dólares o historiales de cobro. El personal de cobranza externa (Cobradores) solo puede interactuar con las deudas vencidas que le han sido asignadas expresamente pedido a pedido.
4. **Cobranza Supeditada a la Entrega Física:** Está terminantemente prohibido registrar cobros o abonos sobre pedidos que no hayan alcanzado el estado de entrega formal (`entregado` o `pagado_parcial`). No existen anticipos ni cobros en tránsito.
5. **No Borrado Físico (Auditoría Integral):** Ningún registro de cliente, pedido, cobro o devolución se destruye de la base de datos. Se utiliza soft-delete (`deleted_at`) auditable. La edición o anulación de cobros es potestad exclusiva de la Dirección (`owner`) y Administración (`admin`), y cualquier modificación invalida la verificación contable previa.

---

## 2. Matriz de Roles, Responsabilidades y Permisos de Negocio

El sistema opera bajo un esquema de 5 roles jerárquicos en español (`snake_case`):

```
       ┌────────────────────────┐
       │   Dueño (owner)        │  Acceso irrestricto, pricing, políticas y gobierno
       └───────────┬────────────┘
                   │
       ┌───────────┴────────────┐
       │ Administrador (admin)  │  Gestión de personal, conciliación, nóminas y clientes
       └───────────┬────────────┘
                   │
       ┌───────────┴────────────┐
       │  Supervisor (superv.)  │  Ruta, aprobación, despacho, consignación stock y cobro 1-21d
       └───────────┬────────────┘
         ┌─────────┴─────────┐
         │                   │
┌────────┴─────────┐ ┌───────┴──────────┐
│ Promotor (prom.) │ │ Cobrador (cobr.) │
│ Captación venta  │ │ Cartera morosa   │
│ Ciego a dinero   │ │ Asignada (+21d)  │
└──────────────────┘ └──────────────────┘
```

### 2.1 Definición y Alcance por Rol

| Rol | Propósito en el Negocio | Facultades Principales | Restricciones Críticas |
| :--- | :--- | :--- | :--- |
| **`owner`** (Dueño) | Dirección general y salvaguarda patrimonial | Acceso global irrestricto; fijación de precios y políticas de crédito; edición/anulación y verificación de cobros; alta de usuarios; selección manual de atribuciones. | Ninguna. |
| **`admin`** (Administrador) | Gestión operativa y contable central | CRUD de usuarios; aprobación de pedidos; edición y soft-delete de cobros; verificación bancaria; liquidación de nóminas; reportes gerenciales. | No puede alterar las políticas estructurales reservadas al Owner salvo delegación. |
| **`supervisor`** (Supervisor de Ruta) | Líder de despacho, evaluación de clientes y custodia de stock | Aprueba o rechaza pedidos en calle; despacha mercadería desde su vehículo; cobra pedidos en plazo y vencidos tempranos (días 1 a 21); transfiere stock; reasigna pedidos. | No edita ni anula cobros ya asentados; no visualiza nóminas generales de otros supervisores. |
| **`cobrador`** (Especialista en Mora) | Recuperación de cartera vencida de alto riesgo | Cobranza exclusiva de pedidos con más de 21 días de antigüedad asignados a su persona; registro de devoluciones totales o parciales por incobrabilidad. | **No ve pedidos no asignados ni deudas al día**; no ve clientes fuera de su cartera morosa; no altera precios ni descuentos; no edita cobros. |
| **`promotor`** (Fuerza de Venta / Captador) | Prospección y colocación comercial | Registro de nuevos clientes; captura de pedidos en estado inicial; consulta de estado cualitativo de entrega y mora de sus clientes. | **Ceguera monetaria absoluta**: no ve montos en USD/Bs, no ve historiales de pago, no cobra dinero bajo ninguna circunstancia. |

### 2.2 Reglas de Atribución Explícita (ADR-32)
Para evitar disputas de comisiones y distorsión de incentivos entre el personal que digita en el sistema y quien ejecuta la acción física en campo:
* **Captación (`pedidos.promotor_id`):** Identifica al promotor responsable de la prospección. Cuando un administrador o dueño digita un pedido en la oficina, debe seleccionar explícitamente al promotor correspondiente en el campo "Captado por".
* **Despacho (`pedidos.supervisor_id`):** Identifica al supervisor que custodia el inventario rodante y entrega físicamente la mercadería.
* **Cobranza (`cobros.cobrador_id` / `cobros.supervisor_id` vs `cobros.registrado_por`):** `registrado_por` es estrictamente el usuario autenticado que cargó el movimiento (auditoría informática). La atribución del cobro se resuelve en cascada:
  $$\text{Atribución Real} = \text{cobrador\_id} \longrightarrow \text{supervisor\_id} \longrightarrow \text{registrado\_por}$$

---

## 3. Estructura Geográfica y Segmentación Territorial

### 3.1 Jerarquía Territorial (ADR-20)
La operación comercial se circunscribe a la región centro-norte de Venezuela, organizada en tres niveles estrictos:
1. **Estado:** Alcance actual exclusivo en **Carabobo** y **Aragua**.
2. **Municipio:** Entidades político-administrativas que agrupan zonas comerciales urbanas e interurbanas.
3. **Zona:** Núcleo territorial y de ruta donde se agrupan los establecimientos comerciales.

```
[ Estado: Carabobo ]
    ├── [ Municipio: Valencia ]
    │       ├── Zona: San Blas
    │       ├── Zona: El Trigal
    │       └── Zona: Santa Rosa
    └── [ Municipio: Naguanagua ]
            └── Zona: Las Quintas
```

### 3.2 Relación Cliente - Zona - Cobrador (ADR-10, ADR-25)
* Un cliente pertenece a **una única zona geográfica** (`clientes.zona_id`).
* **La zona no es de exclusividad de un solo cobrador:** Varios cobradores y supervisores pueden transitar la misma zona.
* **El cliente no se asigna a un cobrador:** La cartera de cobranza se gestiona a nivel de **pedido vencido moroso** (`pedidos.cobrador_asignado_id`). Un cliente puede tener un pedido corriente atendido por su supervisor de ruta habitual y un pedido moroso asignado temporalmente a un cobrador especializado.

---

## 4. Ciclo de Vida del Cliente y Evaluación de Riesgo

### 4.1 Captación y Expediente del Cliente
El registro de un cliente puede ser efectuado por Promotores, Supervisores, Administradores o Dueño. Requiere:
* **Datos de Identificación:** Nombre o razón social, número de teléfono (normalización con formato local o internacional +58) y Cédula/RIF con selector de tipo obligatorio:
  * `V`: Venezolano natural
  * `E`: Extranjero
  * `J`: Jurídico / Empresa
  * `P`: Pasaporte
* **Geolocalización Obligatoria:** Coordenadas latitud y longitud. Si el fix de satélite falla por cobertura o hardware, se exige ingreso o ajuste manual guiado en mapa (`ubicacion_fuente` = `manual` vs `gps`).
* **Expediente Visual Opcional:** Hasta 3 fotografías digitales (Fachada del local, Documento de Identidad frontal, Foto del cliente). Su omisión no bloquea la venta, permitiendo agilidad en zonas de riesgo delictivo.

### 4.2 Score Crediticio Determinista (0 - 100)
El score del cliente es computado automáticamente por el motor de negocio a partir de su historial real de comportamiento (ADR-11). No es editable manualmente por ningún usuario.

$$\text{Score Base} = 50$$

$$\text{Score Final} = \text{clamp}_{0}^{100}\left( 50 + \left[ \frac{\text{Créditos Saldados} - \text{Créditos Vencidos Impagos}}{\text{Total Pedidos Entregados}} \times 40 \right] + \text{Bonificación Recompra} - \text{Penalización Rechazos} \right)$$

* **Bonificación por Recompra:**
  * Si $\text{Total Pedidos Históricos} \ge 3 \longrightarrow +10 \text{ puntos}$.
  * Si $\text{Total Pedidos Históricos} = 2 \longrightarrow +5 \text{ puntos}$.
* **Penalización por Rechazos en Puerta:**
  * Por cada pedido en estado `rechazado` imputado al cliente $\longrightarrow -5 \text{ puntos}$.
* **Clasificación del Cliente:**
  * **Excelente (80 - 100):** Cliente prémium, elegible para aumentos de límite de crédito y atención prioritaria.
  * **Bueno (65 - 79):** Cumplimiento satisfactorio.
  * **Regular (50 - 64):** Cliente nuevo o con demoras esporádicas.
  * **Riesgo / Crítico (< 50):** Bloqueo sugerido de nuevos créditos; solo venta al contado riguroso.

### 4.3 Política de Inactivación Automática (7 Días)
* Un cliente que acumule **7 días continuos sin registrar nuevos pedidos** pasa automáticamente a estado inactivo (`activo = false`).
* **Efecto operativo:** El cliente desaparece de las rutas diarias de captación para mantener la agilidad del promotor.
* **Excepción de Cobranza:** Si el cliente inactivo posee saldos de deuda pendientes, **permanece plenamente visible** en las consolas de supervisores y cobradores hasta su extinción.
* **Reactivación:** El registro de un nuevo pedido exitoso restaura automáticamente al cliente al estado activo (`activo = true`), contabilizando en los KPIs del período como "Cliente Reactivado".

---

## 5. Catálogo de Productos y Arquitectura de Precios

### 5.1 Catálogo Mono-producto Actual y Extensión Multi-producto (ADR-36)
* **Producto Base Vigente:** `"Galletas Trigo de Oro 90g"`. Cantidad por pedido variable (bultos / unidades).
* **Diseño Desacoplado Multi-producto:** Toda la lógica de precios, stock e impuestos admite la coexistencia de múltiples referencias (SKU). Cada producto posee:
  * Identificador y nombre comercial.
  * Precio base contado en USD.
  * Precio base crédito en USD.
  * Tasa de IVA aplicable (por defecto 16% o exento 0%).
  * Nivel de stock mínimo para alerta de reposición.

### 5.2 Estructura de Precios por Tipo de Venta
El sistema contempla dos listas de precio unitario en USD:
1. **Precio Contado (`precio_unitario_contado`):** Precio preferencial para liquidación inmediata o en ventana máxima de 3 días.
2. **Precio Crédito (`precio_unitario_credito`):** Precio de lista que incorpora el costo de financiamiento a 15 días.
* **Gobierno de Precios:** Solo `owner` y `admin` pueden modificar los precios base globales en la configuración (`/mas/ajustes`).
* **Flexibilidad en Ruta:** Al capturar un pedido, el precio unitario base se carga por defecto según el tipo de venta, pero puede ser editado excepcionalmente en el pedido si el usuario cuenta con los permisos de delegación comercial.

---

## 6. Ciclo de Vida del Pedido y Máquina de Estados

El pedido representa el compromiso de venta mercantil.

```
                ┌──────────────┐
                │   CAPTADO    │
                └──────┬───────┘
                       │
         ┌─────────────┴─────────────┐
         ▼                           ▼
  ┌──────────────┐            ┌──────────────┐
  │   EVALUADO   │            │  RECHAZADO   │ (Terminal - Cliente)
  └──────┬───────┘            └──────────────┘
         │
         ├───────────────────────────┐
         ▼                           ▼
  ┌──────────────┐            ┌──────────────┐
  │  ENTREGADO   │            │  CANCELADO   │ (Terminal - Empresa)
  └──────┬───────┘            └──────────────┘
         │
         ├─── Pago parcial ──────► ┌────────────────────┐
         │                         │   PAGADO_PARCIAL   │
         │                         └─────────┬──────────┘
         │                                   │ Pago complementario
         ├─── Pago 100% ─────────────────────┼─────────┐
         │                                   │         │
         │ Devolución total                  ▼         ▼
         ▼                          ┌────────────────────┐
  ┌──────────────┐                  │    PAGADO_TOTAL    │ (Terminal - Concluido)
  │   DEVUELTO   │                  └────────────────────┘
  └──────────────┘ (Terminal)
```

### 6.1 Catálogo Exhaustivo de Estados de Pedido

| Estado | Significado de Negocio | Responsable Típico | Impacto Financiero / Stock |
| :--- | :--- | :--- | :--- |
| **`captado`** | Pedido tomado en campo por el promotor o digitado en oficina; pendiente de validación física o crediticia. | Promotor / Admin | Sin reserva contable definitiva; sin impacto en stock físico. |
| **`evaluado`** | Aprobado por el supervisor tras verificar viabilidad de cobro y disponibilidad de stock en el vehículo. | Supervisor | Reserva lógica de despacho; listo para entrega en ruta. |
| **`rechazado`** | Desestimado en el punto de venta por **voluntad o impedimento del cliente** (local cerrado, desistimiento, falta de liquidez). | Supervisor | **Terminal**. No afecta stock. No exige foto obligatoria. Penaliza score (-5 pts). |
| **`cancelado`** | Anulado por **decisión administrativa o empresarial** (quiebra comercial, zona peligrosa sobrevenida, error de captura). | Admin / Owner | **Terminal**. No penaliza el score crediticio del cliente. |
| **`entregado`** | Mercadería traspasada físicamente al cliente. Nace la deuda comercial y el compromiso de pago. | Supervisor | **Descuenta stock del vehículo**. Fija fecha de vencimiento. Abre ventana de cobro. |
| **`pagado_parcial`**| Se han recibido y aplicado abonos válidos, pero persiste un saldo pendiente de cobro. | Supervisor / Cobrador | Deuda en estado `pagando`. Admite nuevos abonos. |
| **`pagado_total`** | La sumatoria de cobros aplicados cubre el 100% del monto total a cancelar. | Cobrador / Supervisor | **Terminal**. Deuda extinguida (`pagado`). Incrementa score crediticio. |
| **`devuelto`** | Mercadería reintegrada físicamente en su totalidad al vehículo del supervisor por rechazo posterior o avería. | Supervisor / Cobrador | **Terminal**. Reintegra stock al vehículo. Extingue la deuda del pedido. |

### 6.2 Reglas de Transición y Devoluciones
* **Diferenciación Crítica entre Rechazo y Cancelación:** El estado `rechazado` responde exclusivamente a causas atribuibles al cliente y afecta sus métricas crediticias; `cancelado` es una decisión corporativa interna de la empresa.
* **Devolución Parcial vs Total:** 
  * Si la devolución abarca solo una porción del pedido, el estado del pedido **no cambia a `devuelto`**; se emite un comprobante de `devoluciones`, se ajusta a la baja el `monto_total_usd` y se reingresan las unidades al stock del vehículo.
  * Solo si se devuelve el 100% de las unidades entregadas, el pedido transiciona a `devuelto`.

---

## 7. Modelo Financiero, Fiscal y Ciclo de Deuda

### 7.1 Reglas Monetarias y Fórmula Fiscal con IVA Incluido (ADR-03, ADR-26)
Todos los cálculos se gobiernan bajo el estándar **Server-Authority** en USD con redondeo bancario a 2 decimales (`redondear2`):
1. **Precio con IVA Incluido:** El precio pactado por unidad ya contiene la alícuota fiscal correspondiente (16% estándar o 0% exento). El cliente final paga el valor acordado sin sorpresas fiscales agregadas.
2. **Subtotal:**
   $$\text{subtotal\_usd} = \text{precio\_unitario\_usd} \times \text{cantidad}$$
3. **Base Gravada tras Descuento:** El descuento en USD es manual y aplica al valor total de la venta:
   $$\text{base\_gravada} = \max(0, \text{subtotal\_usd} - \text{descuento\_usd})$$
4. **Desglose Informativo del IVA (Parte Contenida):**
   $$\text{iva\_usd} = \text{base\_gravada} \times \frac{\text{iva\_pct}}{100 + \text{iva\_pct}}$$
5. **Monto Total a Cancelar:**
   $$\text{monto\_total\_usd} = \text{base\_gravada} + \text{recargo\_mora\_usd}$$
6. **Saldo Pendiente de Cobro:**
   $$\text{saldo\_pendiente\_usd} = \max\left(0, \text{monto\_total\_usd} - \sum \text{cobros.monto\_usd}\right)$$

### 7.2 Conversión de Contado a Crédito con Penalización de Precio (ADR-30, ADR-33)
* **Ventana de Contado:** Un pedido pactado bajo la modalidad `contado` goza de una ventana de **3 días continuos** desde su entrega física para ser pagado íntegramente.
* **Conversión Automática al Día 3:** Si al expirar los 3 días existe cualquier saldo deudor impago:
  1. El pedido muta automáticamente a `tipo_venta = 'credito'`.
  2. Se preserva el registro de origen: `tipo_venta_original = 'contado'` y se sella la fecha `convertido_a_credito_at`.
  3. **Recálculo Inmediato al Precio de Crédito:** Para evitar el arbitraje ventajoso (comprar a precio barato de contado sabiendo que se pagará tarde), el precio unitario se eleva automáticamente a `precioUnitarioCredito`, recalculando en cascada subtotal, IVA contenido y monto total.
  4. La fecha límite de pago se extiende a **15 días a partir de la fecha de entrega original**.

### 7.3 Ciclo Calibrado de Deuda y Mora en 3 Fases (ADR-18, ADR-34)
Para equilibrar la flexibilidad comercial en la calle con el rigor de cobro, el ciclo de crédito de 15 días se estructura en 3 fases:

```
Entrega
  │
  ├─────────────────── Días 1 a 15: FASE 1 ───────────────────┤ Vencimiento (Día 15)
  │  Crédito activo / En curso (`deuda_estado: pendiente/pagando`) │
  │  Gestión preventiva supervisor (visita días 11-14)         │
  │                                                            │
  ├─────────────────── Días 16 a 21: FASE 2 ──────────────────┤ Fin Gracia (Día 21)
  │  Vencimiento temprano (`deuda_estado: vencido`)             │
  │  Gestión directa y exclusiva del Supervisor                │
  │  SIN RECARGO DE MORA                                       │
  │                                                            │
  └─────────────────── Días 22 en adelante: FASE 3 ────────────┘
     Cliente Moroso (+21 días desde entrega)
     APLICACIÓN DE RECARGO ÚNICO DEL 16% SOBRE BASE IMPONIBLE
     Asignación a cobranza externa (`cobrador_asignado_id`)
```

* **Fase 1 — Días 1 a 15 desde entrega (Crédito Activo):** El pedido está dentro de su plazo legal. El supervisor realiza seguimiento preventivo entre los días 11 y 14.
* **Fase 2 — Días 16 a 21 desde entrega (Vencimiento Temprano / Gracia Supervisor):** El pedido supera la fecha estipulada de vencimiento y se marca como `vencido`. Corresponde a los primeros 6 días post-vencimiento (`diasMora = 6`). Durante esta ventana, el supervisor gestiona el cobro sin castigar comercialmente al cliente con recargos de mora.
* **Fase 3 — Días +21 desde entrega (Morosidad Grave):** Habiendo transcurrido más de 6 días desde el vencimiento (día 22 en adelante desde la entrega):
  1. Se gatilla el **recargo único por mora del 16%** sobre la base original facturada (no sobre el saldo residual):
     $$\text{recargo\_mora\_usd} = \text{base\_gravada} \times 0.16$$
  2. El pedido pasa a estado moroso y se habilita la asignación a un cobrador especializado (`cobrador_asignado_id`).
  3. Todo abono posterior se imputa con prelación a cubrir la base facturada y en última instancia el recargo de mora.

---

## 8. Cobranza, Conciliación Diaria y Arqueo de Caja

### 8.1 Métodos de Pago Habilitados y Reglas de Liquidación

| Método | Moneda de Pago | Exigencia de Banco Emisor | Exigencia de N° Transacción |
| :--- | :--- | :--- | :--- |
| **Efectivo USD** | USD | Prohibido (`null`) | No aplica / Opcional |
| **Efectivo Bs** | VES | Prohibido (`null`) | No aplica / Opcional |
| **Pago Móvil** | VES | **Obligatorio** (Catálogo SUDEBAN) | **Obligatorio (Sólo dígitos, mín. 6)** |
| **Transferencia** | VES | **Obligatorio** (Catálogo SUDEBAN) | **Obligatorio (Sólo dígitos, mín. 6)** |
| **Zelle** | USD | Prohibido (`null`) | **Obligatorio (Identificador banco)** |
| **Binance Pay**| USD | Prohibido (`null`) | **Obligatorio (Order / TxID)** |

* **Regla Monetaria de Bancos (ADR-23):** Los bancos emisores solo aplican a instrumentos en bolívares (VES). Al marcar un pago en divisa extranjera, el campo se anula y limpia automáticamente.
* **Catálogo Bancario Verificado:** Restringido a entidades financieras operativas avaladas por SUDEBAN (incluyendo nuevas instituciones digitales como N58 y R4 Banco).

### 8.2 Blindaje Anti-Duplicados (ADR-24)
Para evitar que un mismo comprobante o captura de pantalla sea reutilizado para justificar pagos en diferentes clientes o rutas, el motor rechaza cualquier transacción que iguale la combinación quíntuple:
$$\{\text{Número de Transacción}\} + \{\text{Banco Emisor}\} + \{\text{Fecha de Cobro}\} + \{\text{Monto}\} + \{\text{Moneda}\}$$
* Los pagos en efectivo físico están exentos de esta colisión al carecer de número de transacción bancaria.

### 8.3 Verificación Bancaria, Auditoría y Soft-Delete (ADR-14, ADR-24, ADR-27)
1. **Verificación Manual en Banco:** Solo `owner` y `admin` pueden marcar un cobro como `verificado` tras cotejar su acreditación efectiva en la cuenta bancaria de la empresa.
2. **Invalidación por Edición:** Cualquier corrección o edición sobre los datos de un cobro (monto, método, fecha) **destruye automáticamente el estado verificado** (`verificado = false`), requiriendo una nueva constatación contable. La edición registra con rigor `editado_por` y `editado_en`.
3. **Soft-Delete y Recálculo de Deuda:** Un cobro erróneo o rebotado solo puede ser eliminado por `owner` o `admin`. La anulación utiliza borrado lógico (`deleted_at = now()`), manteniendo la auditoría forense y recalculando de inmediato el saldo, estado de deuda y estado operativo del pedido.

### 8.4 Arqueo de Conciliación Diaria y Comprobantes
* **Arqueo por Método de Pago:** Totalización al cierre de ruta segregando cobros por método, montos equivalentes en USD y VES a la tasa pactada, y porcentaje de cobros ya verificados vs. pendientes de conciliar.
* **Comprobante Digital Compartible (WhatsApp / Portapapeles):** Emisión de texto formateado oficial con código correlativo de recibo (`REC-XXXXX`), monto abonado en divisa y bolívares, identificación del cobrador y saldo actualizado del pedido.

---

## 9. Logística y Control de Inventario en Vehículo (Van Stock)

### 9.1 Modelo de Consignación Rodante
El inventario para la venta de campo no reside en un almacén central accesible al público; se moviliza bajo **consignación y custodia personal del Supervisor** en su vehículo.
* El supervisor responde patrimonialmente por el saldo neto de unidades en su vehículo.
* **Saldo de Stock Actual:**
  $$\text{Stock Actual} = \sum_{\text{movimientos no eliminados}} \text{cantidad}$$

### 9.2 Tipos de Movimientos de Stock

| Movimiento | Signo | Causa Operativa | Documentación Exigida |
| :--- | :---: | :--- | :--- |
| **`carga`** | $+$ | Dotación inicial o recarga desde el almacén principal. | Número de guía o remisión central. |
| **`entrega`** | $-$ | Despacho formal al marcar un pedido en estado `entregado`. | Enlace mandatorio a `pedido_id`. |
| **`devolucion`** | $+$ | Reingreso al vehículo de producto devuelto por el cliente. | Registro formal en `devoluciones`. |
| **`transferencia`**| $\pm$ | Traspaso de mercadería entre dos vehículos de supervisores en ruta. | Movimiento espejo con notas obligatorias. |
| **`descarga`** | $-$ | Devolución de excedentes o fin de jornada al almacén central. | Acta de entrega y recepción. |
| **`ajuste`** | $\pm$ | Corrección justificada por merma, rotura o diferencia de conteo. | Aprobación exclusiva `admin`/`owner`. |

---

## 10. Inteligencia de Negocio, KPIs y Analítica de Campo

### 10.1 Índice de Recaudación por Cohorte (BPP %) vs Ticket Promedio (ADR-31)
El indicador de **Buenos Pagadores (BPP)** no se mide como un promedio distorsionado de dinero, sino como el **rendimiento porcentual de cobranza sobre una cohorte estricta de entregas**:
* **Cohorte:** Universo de pedidos entregados dentro de un rango de fechas (`fecha_entrega`).
* **Corte de Medición:** Fecha límite pactada para evaluar el cobro (por defecto, inicio de cohorte + 15 días).

$$\text{BPP \% (Índice de Recaudación)} = \frac{\sum \text{Cobros aplicados a la cohorte con fecha} \le \text{corte}}{\text{Total Facturado Base de la Cohorte}} \times 100$$

* **Métricas Separadas Complementarias:**
  * **Ticket Promedio:** $\frac{\text{Total Facturado}}{\text{Cantidad de Pedidos Entregados}}$ (expresado en USD/pedido).
  * **Tasa de Cobro a Tiempo:** % cobrado exactamente al día del vencimiento original sobre la factura base.
  * **Recuperación Posterior:** Montos recaudados después de superada la fecha de corte de la cohorte.
* **Atribución de BPP:** Se imputa al **Supervisor** (gestión de entrega y cobranza inicial) y al **Cobrador** (cartera morosa asignada). **El Promotor no interviene en la dimensión de BPP.**

### 10.2 Métricas de Salud de Cartera y Supervisión Preventiva (ADR-28, ADR-35)
1. **Calidad de Cartera por Promotor:** Mide el porcentaje de pedidos captados por cada promotor que terminan superando los 21 días de antigüedad (morosidad crítica):
   $$\text{Tasa de Mora Promotor \%} = \frac{\text{Pedidos Morosos (+21 días)}}{\text{Total Pedidos Captados}} \times 100$$
   * Permite clasificar al personal de ventas en semáforos de riesgo: **Bajo ($\le 10\%$)**, **Medio (11-20%)**, **Alto ($>20\%$)**.
2. **Cobranza Preventiva (Días 11 al 14):** Lista operativa de pedidos a crédito que se encuentran a 1 a 4 días de su vencimiento legal, permitiendo llamadas o visitas de recordatorio para evitar la caída en mora.
3. **Proyección de Flujo de Cobranza a 7 Días:** Calendario consolidado en USD de las cuentas por cobrar que vencen en los próximos 7 días, clasificado por día de la semana y zona territorial para orientar el ruteo del supervisor.
4. **Cartera Vencida por Zona / Estado:** Gráfico dinámico ordenado de mayor a menor saldo deudor con selector (toggle) para agrupar por zona específica o por estado geográfico consolidado.
5. **Unidades Despachadas:** Total físico de producto entregado al comercio en el período analizado, independientemente de la fecha o estatus del pago.
6. **Asistencia Laboral Derivada:** En ausencia de reloj control biométrico en calle, la asistencia del personal se certifica automáticamente por la **actividad comercial real**: un día se contabiliza como asistido si el usuario generó al menos un pedido o visita formal en el sistema.

---

## 11. Módulos de Expansión (Especificación para Desarrollo Futuro)

### 11.1 Módulo de Visitas Programadas
* **Objetivo:** Planificación y ruteo estructurado de visitas a clientes en calle con propósitos definidos.
* **Tipología de Visita:** Una misma parada programada puede contener una o varias intenciones de negocio:
  * `incluye_cobro`: Gestión de cobranza preventiva o morosa.
  * `incluye_cambio`: Sustitución de producto averiado o por vencer.
  * `incluye_devolucion`: Retiro de mercadería y ajuste contable.
* **Estados de la Visita:**
  * `programada`: Agendada para una fecha futura con notas y geocódigo de ubicación.
  * `completada`: Ejecutada en campo (vinculada al cobro o devolución resultante).
  * `cancelada`: No ejecutada por causa justificada del cliente o supervisor.

### 11.2 Módulo de Tabuladores de Incentivos y Recompensas
* **Objetivo:** Motor de cálculo automático de comisiones, puntos y estímulos económicos por productividad en ruta.
* **Tipos de Recompensa (`tipo_recompensa`):**
  1. `unidades_vendidas`: Puntos acumulados por volumen de cajas/bultos entregados con éxito.
  2. `asistencia`: Bonificación por regularidad semanal/mensual sin ausencias comerciales.
  3. `pedidos_viejos`: Estímulo por cobro y liquidación de deudas con más de 30 días de antigüedad.
  4. `volumen_cobrado`: Porcentaje directo o escala sobre el total de USD efectivamente verificado en cuenta.
* **Reglas de Conversión:** Los puntos acumulados se valorizan según el tabulador fijado por la Dirección para su liquidación en la nómina operativa.

### 11.3 Módulo de Nóminas Operativas
* **Objetivo:** Emisión, liquidación y pago de compensaciones salariales y comisiones para el personal de campo.
* **Ciclo de Nómina:**
  * **Período:** Quincenal o mensual por usuario (`usuario_id`).
  * **Composición:** Sueldo base + Comisiones liquidadas por BPP/Volumen + Recompensas aprobadas $-$ Anticipos o deducciones.
  * **Estados de Nómina (`estado_nomina`):**
    * `pendiente`: Borrador preliminar en revisión de administración.
    * `pagada`: Fondos transferidos con fecha de pago, comprobante y sello de `pagado_por`.

---

## 12. Historias de Usuario Canónicas y Criterios de Aceptación (Gherkin)

### US-01: Captación de Cliente en Ruta
**Como** Promotor de ventas,  
**Quiero** registrar a un nuevo comerciante con sus datos, ubicación y fotos,  
**Para** incorporarlo a la cartera comercial y habilitarle pedidos.

* **Criterio 1.1 (Validación de Identidad):**
  * *Dado* que el promotor ingresa la cédula o RIF,
  * *Cuando* selecciona el tipo (`V`, `E`, `J`, `P`),
  * *Entonces* el sistema solo admite números en el documento y normaliza el teléfono a formato internacional.
* **Criterio 1.2 (Geolocalización Resiliente):**
  * *Dado* que el GPS no tiene cobertura o precisión suficiente,
  * *Cuando* falla la lectura satelital,
  * *Entonces* el sistema permite posicionar el pin manualmente en el mapa marcando `ubicacion_fuente = manual`.
* **Criterio 1.3 (Fotos Opcionales):**
  * *Dado* que el promotor está en una zona de alto riesgo delictivo,
  * *Cuando* decide no tomar fotos de fachada o cédula,
  * *Entonces* el sistema permite guardar el cliente exitosamente con fotos en `null`.

### US-02: Conversión Automática de Contado Impago a Crédito
**Como** Motor financiero del ERP,  
**Quiero** transformar a crédito los pedidos de contado no saldados al tercer día,  
**Para** penalizar el precio preferencial y exigir el pago bajo las condiciones crediticias vigentes.

* **Criterio 2.1 (Detección de Vencimiento de Ventana):**
  * *Dado* un pedido entregado bajo `tipo_venta = 'contado'` con fecha de entrega hace más de 3 días,
  * *Cuando* la sumatoria de cobros aplicados es menor al monto total facturado,
  * *Entonces* el sistema cambia su `tipo_venta` a `credito` y sella `convertido_a_credito_at`.
* **Criterio 2.2 (Ajuste de Precio y Recálculo):**
  * *Dado* el pedido en conversión a crédito,
  * *Cuando* se ejecuta el proceso de conversión,
  * *Entonces* el precio unitario se eleva automáticamente a `precioUnitarioCredito`, recalculando subtotal, IVA contenido y total a cancelar, extendiendo el vencimiento a 15 días desde la entrega original.

### US-03: Aplicación de Recargo Único por Mora a los 21 Días
**Como** Director Comercial,  
**Quiero** que los pedidos con más de 21 días de antigüedad reciban un recargo del 16%,  
**Para** compensar la desvalorización financiera e incentivar la liquidación inmediata.

* **Criterio 3.1 (Regla de Exclusión Temprana):**
  * *Dado* un pedido entregado que tiene entre 16 y 21 días de antigüedad (días 1 a 6 de vencido),
  * *Cuando* el supervisor gestiona el cobro,
  * *Entonces* el sistema muestra la deuda como vencida pero con `recargo_mora_usd = 0`.
* **Criterio 3.2 (Detonación de Recargo a los 21 Días):**
  * *Dado* un pedido que cumple 22 días desde su entrega sin cancelarse,
  * *Cuando* el motor de deuda evalúa el saldo,
  * *Entonces* aplica el 16% sobre la base gravada del pedido, sumándolo a `monto_total_usd` y permitiendo la asignación a un cobrador.

### US-04: Registro y Verificación de Cobros con Blindaje Anti-Duplicados
**Como** Supervisor o Cobrador,  
**Quiero** asentar un pago móvil recibido de un cliente,  
**Para** amortizar su deuda comercial de inmediato.

* **Criterio 4.1 (Validación de Transacción en VES):**
  * *Dado* un pago registrado en bolívares mediante Pago Móvil o Transferencia,
  * *Cuando* el usuario completa el formulario,
  * *Entonces* el sistema exige obligatoriamente seleccionar el banco emisor del catálogo SUDEBAN y digitar una referencia numérica de al menos 6 dígitos.
* **Criterio 4.2 (Rechazo de Duplicados):**
  * *Dado* que se intenta registrar una referencia que ya existe para el mismo banco, fecha, monto y moneda,
  * *Cuando* se solicita el guardado,
  * *Entonces* el sistema bloquea la operación informando duplicidad bancaria.
* **Criterio 4.3 (Invalidación por Edición de Cobro):**
  * *Dado* un cobro verificado previamente por administración,
  * *Cuando* el administrador modifica su monto o fecha,
  * *Entonces* el cobro pierde la marca de verificación (`verificado = false`) y queda pendiente de nueva revisión.

---

## 13. Glosario de Términos de Negocio

* **Base Gravada:** Importe del pedido tras deducir los descuentos manuales otorgados, sobre el cual se desglosa el IVA contenido.
* **BPP (Índice de Recaudación por Cohorte):** Indicador porcentual de eficiencia de cobro que divide los dólares recuperados a la fecha de corte entre el total facturado de la cohorte entregada.
* **Ceguera Monetaria del Promotor:** Principio de diseño donde el usuario con rol promotor carece de acceso a visualización de dólares, bolívares, estados de cuenta detallados o cobros de sus clientes.
* **Contado Comercial:** Modalidad de venta con precio preferencial sujeta a liquidación total en un plazo perentorio de 3 días desde la entrega física.
* **Crédito de Ruta:** Financiamiento comercial de mercadería otorgado al cliente con plazo estándar de 15 días continuos.
* **Morosidad Crítica (+21 días):** Estado en el que incurre un pedido que excede los 6 días de gracia posteriores a su vencimiento de 15 días, activando el recargo del 16% y habilitando la cobranza externa.
* **Parte Contenida de IVA:** Método de cálculo tributario en el que el impuesto ya forma parte integral del precio unitario de venta y se desglosa matemáticamente dividiendo entre $(1 + \text{alícuota})$.
* **Server-Authority:** Principio arquitectónico por el cual las cifras monetarias, saldos y estados de deuda son computados exclusivamente por la lógica central del servidor, rechazando cálculos provenientes del cliente.
* **Van Stock (Inventario Rodante):** Existencias físicas de mercadería que se transportan en los vehículos de los supervisores bajo la modalidad de consignación operativa.
