---
title: PRD — Documento de Requisitos de Producto y Lógica de Negocio Canónica
product: Briannoel ERP — Venta de Campo en Ruta
status: Approved / Canonical Business Truth
version: 2.1
last_updated: 2026-11-06
owner: Project Owner & Product Management
domain: Pure Business Logic & Domain Specifications
references:
  - docs/decisions/DECISIONES.md (ADR-01 a ADR-43)
  - DESIGN.md (Sistema de Diseño Apple-Fintech y Componentes Atómicos)
  - docs/architecture/Backend_Schema.md (Esquema y Seguridad)
  - docs/architecture/TRD.md (Arquitectura Técnica)
  - docs/product/User_Journeys.md (User Journeys y Roadmap)
  - docs/product/UX_Design_Brief.md (Guía de Diseño UX/UI)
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
4. **Cobranza Supeditada a la Entrega Física:** Está terminantemente prohibido registrar cobros o abonos sobre pedidos que no hayan alcanzado el estado de entrega formal (`entregado`). No existen anticipos ni cobros en tránsito.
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
  * Por cada pedido en estado `cancelado` con motivo de rechazo en puerta por el cliente $\longrightarrow -5 \text{ puntos}$.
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

## 6. Ciclo de Vida del Pedido y Máquina de Estados (ADR-38)

El pedido representa el compromiso comercial y operativo de venta física. Se gobierna bajo un esquema racionalizado de **exactamente 5 estados operativos**, desacoplando el estado de entrega física del seguimiento de deuda y cobranza (`deuda_estado`):

```
                ┌──────────────┐
                │   CAPTADO    │ (Preventa / Digitación)
                └──────┬───────┘
                       │
         ┌─────────────┴─────────────┐
         ▼                           ▼
  ┌──────────────┐            ┌──────────────┐
  │   EVALUADO   │            │  CANCELADO   │ (Terminal - Rechazo en puerta / Anulado)
  └──────┬───────┘            └──────────────┘
         │                           ▲
         ├───────────────────────────┤ (Cancelación administrativa o devolución total)
         ▼                           │
  ┌──────────────┐                   │
  │  ENTREGADO   │───────────────────┘
  └──────┬───────┘
         │
         ├─── Saldo llega a $0.00 (Pago 100% automático) ────────┐
         │                                                       ▼
         │                                            ┌────────────────────┐
         └─── Saldo <= Umbral ($1 USD) (Cierre manual admin) ─►│      CERRADO       │ (Terminal - Concluido)
                                                      └────────────────────┘
```

### 6.1 Catálogo Racionalizado de Estados de Pedido (5 Estados)

| Estado | Significado Operativo | Responsable | Impacto en Stock / Deuda |
| :--- | :--- | :--- | :--- |
| **`captado`** | Pedido tomado en campo por promotor o digitado en oficina; pendiente de validación física o crediticia. | Promotor / Admin | Sin reserva contable definitiva; sin impacto en stock físico de vehículo. |
| **`evaluado`** | Aprobado por el supervisor tras verificar solvencia del cliente y stock en su unidad móvil. | Supervisor | Reserva lógica de despacho; listo para ruta de entrega. |
| **`entregado`** | Mercadería traspasada físicamente al cliente. Nace la deuda comercial (`deuda_estado`). | Supervisor | **Descuenta stock del vehículo**. Fija fecha de vencimiento. Abre cobranza en calle. |
| **`cerrado`** | Pedido concluido y liquidado. Se alcanza de forma **automática** al recibir el 100% del pago o **manualmente** por `owner`/`admin` si el saldo residual es $\le$ umbral. | Sistema / Admin / Owner | **Terminal**. Deuda extinguida (`deuda_estado = pagado`). Mejora score crediticio. |
| **`cancelado`** | Anulación terminal unificada: desestimación en puerta por el cliente (`motivo_rechazo`), anulación de oficina o devolución total de mercadería. | Supervisor / Admin / Owner | **Terminal**. Si ya había sido entregado, reingresa stock al vehículo. No admite cobros. |

> **Desacople de la Cobranza:** Se eliminan los antiguos estados redundantes `pagado_parcial` y `pagado_total`. Una vez que el pedido está `entregado`, el progreso del cobro se monitorea exclusivamente a través del eje financiero: `deuda_estado` ∈ {`pendiente`, `pagando`, `vencido`, `pagado`}.

### 6.2 Reglas de Transición y Devoluciones
* **Unificación de Rechazo y Cancelación:** El estado `cancelado` centraliza cualquier no-concreción de la venta. Para mantener la analítica y el cálculo del score crediticio, el campo `motivo` / `motivo_rechazo` preserva la causa: si fue rechazo en puerta por culpa del cliente, se penaliza el score (-5 pts); si fue anulación empresarial, el score queda intacto.
* **Devolución Parcial vs Total:** 
  * **Devolución parcial:** El pedido permanece en `entregado`, se genera un comprobante en `devoluciones`, se reduce proporcionalmente el total a cancelar y se reingresan las unidades al stock del vehículo.
  * **Devolución total (100% del pedido):** El pedido transiciona a `cancelado` con motivo "Devolución total", se restituye la totalidad de las unidades al vehículo y se extingue la deuda.

### 6.3 Cierre Manual de Cuentas por Saldo Residual Menor (ADR-38)
* **Facultad Exclusiva:** Solo roles con autoridad de gobierno (`owner` y `admin`) pueden ejecutar el cierre manual.
* **Umbral de Tolerancia Configurable:** Parámetro `configuracion.umbral_cierre_manual_usd` (valor por defecto: **$1.00 USD**, modificable en `/mas/ajustes`).
* **Regla de Negocio:**
  * Si $\text{saldo\_pendiente\_usd} \le \text{umbral}$, se habilita la acción "Cerrar cuenta / condonar saldo".
  * El sistema no altera los campos históricos `monto_total_usd` ni `monto_pagado_usd` para preservar la integridad de la auditoría.
  * Se asientan formalmente los campos de condonación:
    * `saldo_condonado_usd = saldo_pendiente_usd`
    * `cerrado_por = auth.uid()`
    * `cerrado_at = now()`
    * `motivo_cierre = texto explicativo`
  * El pedido pasa de inmediato a estado `cerrado` y `deuda_estado` a `pagado`.
* **Fórmula de Saldo Pendiente Auditado:**
  $$\text{saldo\_pendiente\_usd} = \max\left(0, \text{monto\_total\_usd} - \sum \text{cobros.monto\_usd} - (\text{saldo\_condonado\_usd} \parallel 0)\right)$$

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

### 8.5 Billetera de Cliente y Saldo a Favor por Sobrepago (ADR-39)
Cuando el importe de un cobro supera el saldo deudor del pedido al que se aplica ($\text{cobro.monto\_usd} > \text{saldo\_pendiente\_usd}$), el excedente se gestiona mediante la **Billetera de Cliente**:
1. **Cancelación del Pedido:** El pedido imputa únicamente la porción requerida para alcanzar saldo \$0.00, transicionando automáticamente a `estado = 'cerrado'` y `deuda_estado = 'pagado'`.
2. **Acreditación Automática en Billetera:** El saldo excedente se suma al haber del cliente en `clientes.saldo_a_favor_usd`:
   $$\text{excedente\_usd} = \text{cobro.monto\_usd} - \text{saldo\_pendiente\_usd}$$
   $$\text{clientes.saldo\_a\_favor\_usd} = \text{clientes.saldo\_a\_favor\_usd} + \text{excedente\_usd}$$
3. **Aplicación a Futuros Pedidos:** En ventas posteriores o pedidos vigentes del mismo cliente, se habilita la opción de amortizar deuda utilizando el saldo a favor disponible, registrando un movimiento de compensación contable sin requerir desembolso adicional del cliente.
4. **Devolución de Saldo a Favor:** Si el comerciante exige la devolución física de su excedente en dinero en efectivo, el desembolso requiere autorización y registro expreso de un `admin` u `owner`.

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

### 11.2 Módulo de Generación Offline de Hoja de Ruta / PDF de Cartera de Cobro (ADR-41)
* **Objetivo:** Proveer al personal de campo (cobradores y supervisores) un instrumento táctico visual de alta densidad informativa, exportable a PDF o imprimible en físico sin requerir conexión a internet.
* **Componentes del Documento:**
  1. **Encabezado y Metadatos:** Cobrador asignado, zonas cubiertas, fecha de emisión, total de clientes e indicador de tasa referencial (BCV / Personalizada en VES/USD).
  2. **Bloque Resumen Financiero:** Saldo total exigible de la cartera ($ y Bs), monto vencido ($ y Bs) y monto por vencer.
  3. **Tarjetas de Ruta por Comercio:** Nombre comercial, razón social, Cédula/RIF, números de teléfono para contacto directo, dirección exacta con punto de referencia y geocódigo.
  4. **Detalle Financiero del Pedido:** Nro de pedido, fecha de entrega, días de crédito transcurridos, días de mora, total de la factura, abonos recibidos y saldo pendiente en USD y Bs.
  5. **Casillas Operativas de Campo:** Casilla de verificación `[ ]`, espacio en blanco para registrar a mano: Monto cobrado ($ / Bs), Método de pago, Nro de comprobante/referencia y Línea para firma o sello del comerciante.
* **Resiliencia Operativa:** Compilado 100% en el navegador del dispositivo a partir del caché local en IndexedDB.

### 11.3 Módulo de Gestión de Flujo de Efectivo Multi-Caja (ADR-42)
* **Objetivo:** Centralizar el control de tesorería de la distribuidora, integrando cobranzas de pedidos, ventas de contado y egresos de operación en ruta.
* **Estructura Multi-Caja:**
  * `Caja Efectivo USD`: Custodia física de dólares billete en caja fuerte o cobradores.
  * `Caja Efectivo Bs`: Efectivo en moneda local recaudado en ruta.
  * `Bancos Nacionales Bs`: Cuentas bancarias en bolívares para Pago Móvil y transferencias.
  * `Cuentas Digitales USD`: Cuentas internacionales, Zelle y monederos electrónicos.
* **Clasificación de Movimientos:**
  * **Ingresos:** Cobranza verificada, contado inmediato, inyecciones de capital y transferencias entre cuentas.
  * **Egresos:** Combustible/gasolina, viáticos y comida de cuadrillas en ruta, mantenimiento de vehículos, fletes, peajes, nóminas operativas y compras a proveedores.
* **Gobernanza:** Supervisores pueden reportar gastos menores en ruta con comprobante digital fotográfico (`pendiente_aprobacion`). Owner y Admin auditan, aprueban o rechazan el movimiento para cuadre del arqueo diario.

### 11.4 Módulo de Nóminas Híbridas (Salario Base + Comisiones + Adelantos) (ADR-43)
* **Objetivo:** Liquidación quincenal o semanal de compensaciones para el equipo comercial y operativo en base a resultados auditables.
* **Reglas de Cálculo:**
  1. `Salario Base`: Retribución fija estipulada por rol en USD referencial.
  2. `Comisiones de Ventas`: Monto fijo o porcentaje asignado al promotor por cada unidad física entregada de pedidos originados por él.
  3. `Comisiones de Cobranza`: Bonificación porcentual o por cumplimiento de meta BPP asignada al cobrador sobre montos efectivamente verificados.
  4. `Adelantos y Préstamos`: Registro y descuento de anticipos entregados durante el ciclo de trabajo.
* **Integración con Flujo de Caja:** Al consolidar y marcar una nómina como `pagada`, el ERP genera de forma automática los egresos contables correspondientes en las cajas seleccionadas. Cada empleado puede consultar su recibo digital en su perfil personal.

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

### US-05: Cierre Manual con Umbral Residual (ADR-38)
**Como** Administrador o Dueño,  
**Quiero** cerrar formalmente pedidos con saldos mínimos insignificantes (centavos de dólar),  
**Para** sanear la cartera de cobranza y evitar visitas estériles por montos irrecuperables.

* **Criterio 5.1 (Validación de Umbral Residual):**
  * *Dado* un pedido con saldo pendiente menor o igual al umbral configurado (ej. \$0.50 USD),
  * *Cuando* el administrador abre la opción de Cierre Residual,
  * *Entonces* el sistema exige ingresar un motivo justificado y habilita el botón de confirmación.
* **Criterio 5.2 (Efecto Contable del Cierre):**
  * *Dado* que el cierre es confirmado,
  * *Cuando* el servidor procesa la solicitud,
  * *Entonces* marca `cerrado_manualmente = true`, cambia `deuda_estado` a `pagado` y registra la auditoría con `cerrado_por` y `cerrado_en`.

### US-06: Gestión de Billetera de Cliente por Sobrepago (ADR-39)
**Como** Cobrador o Cajero,  
**Quiero** registrar un pago que excede el saldo de un pedido (por redondeo de billetes o pago móvil),  
**Para** abonar el excedente automáticamente a la billetera de saldo a favor del cliente.

* **Criterio 6.1 (Detección de Sobrepago y Generación de Saldo a Favor):**
  * *Dado* un pedido con saldo de \$20.00 USD y un cobro registrado por \$25.00 USD,
  * *Cuando* el usuario confirma el cobro sin marcar entrega de vuelto en efectivo,
  * *Entonces* el pedido queda saldado en \$20.00 y la diferencia de \$5.00 USD se acredita automáticamente en `clientes.saldo_favor_usd`.
* **Criterio 6.2 (Consumo de Saldo a Favor en Nuevos Cobros):**
  * *Dado* un cliente con \$5.00 USD en su billetera y un nuevo pedido con saldo adeudado,
  * *Cuando* se registra un cobro,
  * *Entonces* la interfaz permite aplicar parcial o totalmente el saldo a favor para amortizar la deuda sin requerir desembolso adicional.

### US-07: Generación Offline de Hoja de Ruta en PDF (ADR-41)
**Como** Cobrador o Supervisor de Ruta,  
**Quiero** generar y descargar una hoja de ruta en PDF con los clientes y pedidos a cobrar del día,  
**Para** contar con una guía de campo física o visual aunque me encuentre en zonas sin cobertura telefónica.

* **Criterio 7.1 (Generación 100% Offline):**
  * *Dado* que el dispositivo se encuentra sin conexión a internet pero tiene datos cargados en IndexedDB,
  * *Cuando* el cobrador pulsa "Exportar Hoja de Ruta PDF" en `/cobros`,
  * *Entonces* el sistema renderiza el documento PDF en menos de 1 segundo directamente en el cliente.
* **Criterio 7.2 (Composición Operativa de Ruta):**
  * *Dado* el PDF generado,
  * *Cuando* se visualiza o imprime,
  * *Entonces* muestra para cada cliente su dirección, teléfono, saldo en USD, equivalente en Bs a la tasa del día, y casillas en blanco para anotar monto cobrado, banco, referencia y firma.

### US-08: Gestión de Flujo de Efectivo y Registro de Egresos de Ruta (ADR-42)
**Como** Supervisor de Campo,  
**Quiero** registrar en la app el gasto de combustible pagado durante la ruta,  
**Para** justificar la salida de efectivo de mi liquidación de cobranza.

* **Criterio 8.1 (Registro de Egreso en Ruta):**
  * *Dado* un gasto operativo efectuado durante la jornada,
  * *Cuando* el supervisor accede al formulario de egreso,
  * *Entonces* selecciona la categoría (`combustible`), la caja origen (`Caja Efectivo USD` o `Bs`), digita el monto y adjunta la foto del comprobante, creándose en estado `pendiente_aprobacion`.
* **Criterio 8.2 (Aprobación y Cuadre de Arqueo):**
  * *Dado* un egreso pendiente de ruta,
  * *Cuando* el Owner revisa la rendición de cuentas,
  * *Entonces* puede aprobar el egreso, debitando formalmente el saldo de la caja y cuadrando el balance diario de tesorería.

### US-09: Liquidación Periódica de Nóminas y Dispersión de Pagos (ADR-43)
**Como** Administrador del ERP,  
**Quiero** liquidar la nómina quincenal consolidando salarios base, comisiones por ventas y cobros, y descontando anticipos,  
**Para** emitir los recibos del personal y registrar el egreso correspondiente en el flujo de caja.

* **Criterio 9.1 (Cálculo Automático de Comisiones):**
  * *Dado* un período de nómina abierto,
  * *Cuando* el administrador ejecuta el cálculo de comisiones,
  * *Entonces* el motor cruza los pedidos entregados del promotor y las cobranzas verificadas del cobrador en las fechas del ciclo, calculando con exactitud los devengos variables.
* **Criterio 9.2 (Descuento de Anticipos y Dispersión):**
  * *Dado* que un colaborador tenía un adelanto aprobado de \$30.00 USD,
  * *Cuando* se genera su liquidación,
  * *Entonces* el neto a pagar descuenta automáticamente los \$30.00 USD, y al marcar la nómina como `pagada` se genera el asiento de egreso en el Flujo de Efectivo.

---

## 13. Estándares Visuales y Criterios Ergonómicos de Interfaz (Apple-Fintech PWA)

Para garantizar la máxima velocidad, adopción y precisión del personal de ruta bajo condiciones adversas de campo (luz solar intensa, vehículos en movimiento, dispositivos móviles de gama media y fatiga visual), la experiencia de usuario (UX) y el diseño de interfaz (UI) de Briannoel ERP se rigen bajo los estándares soberanos definidos en [`DESIGN.md`](../../DESIGN.md).

### 13.1 Principios Ergonómicos Fundamentales

1. **Doctrina Anti-Monolítica (Cero Formularios Verticales Tradicionales):**
   * Queda terminantemente prohibido el diseño de pantallas o modales con más de tres (3) campos de texto apilados verticalmente de forma tradicional.
   * La captura de datos se estructura mediante la jerarquía Fintech: **Monto/Dato Hero Principal (`HeroAmountDisplay`) → Conmutador de Moneda en Cápsula (`CapsuleToggle`) → Selector de Entidad en Pastilla (`Pill`) → Carrusel Horizontal de Chips de Atributos (`AttributeChipRow`) → Filas Compactas Clave-Valor (`CompactFieldRow`)**.

2. **Ergonomía de la Zona del Pulgar (Thumb Zone):**
   * El tercio inferior de la pantalla se reserva exclusivamente para los elementos de interacción más frecuentes y críticos: teclado numérico integrado (`NumericKeypad`), botones de confirmación de acción directa (`[ ✓ ]`) y navegación principal.
   * Todas las operaciones numéricas de alta frecuencia (cobros, pagos, egresos de caja, arqueos, cantidades de pedidos) disponen de teclado numérico táctil embebido en la zona natural del pulgar, eliminando la dependencia del teclado virtual flotante del sistema operativo que oscurece el contenido.

3. **Piso de Accesibilidad Táctil ($\ge 44 \times 44\text{px}$):**
   * Todo elemento interactivo (botones, pastillas, chips, teclas del teclado táctil y filas de entrada) posee una superficie de toque mínima garantizada de $44 \times 44$ píxeles, con un objetivo preferencial de 48px para teclas numéricas, evitando pulsaciones accidentales en movimiento.

4. **Doctrina No-Hover y Micro-Interacciones Táctiles:**
   * La interfaz está diseñada exclusivamente para pantallas táctiles. No se admiten estados ni datos ocultos dependientes de eventos `:hover`.
   * Todo control interactivo ofrece respuesta inmediata de micro-escalado visual (`active:scale-[0.98]`) y retroalimentación háptica visual de alto contraste.

5. **Legibilidad Solar y Contraste Extremo:**
   * Se exige cumplimiento estricto del estándar de contraste WCAG AA+ sobre paleta clara (`#F8FAFC` base y `#FFFFFF` en superficies elevadas), con tipografía en tonalidades Slate profundo (`#0F172A`) y cifras tabulares con espaciado monoespaciado (`Geist Mono`) para asegurar lectura nítida bajo sol directo.

---

### 13.2 Especificación Ergonómica y Criterios UX por Flujo Operativo

#### 1. Panel de Control y Resumen Ejecutivo (`/`)
* **Hero de Indicadores Clave:** Métricas de facturación, recaudación y pedidos en curso presentadas en tarjetas compactas con jerarquía contundente, separadas por pastillas de período (`Hoy`, `Semana`, `Mes`).
* **Acceso Operativo Directo:** Rejilla ergonómica de botones de acción rápida para iniciar pedido, registrar cobro o consultar clientes en un solo toque.

#### 2. Gestión y Emisión de Pedidos (`/pedidos`, `/pedidos/nuevo`)
* **Selector Rápido de Condición y Cliente:** Conmutador en cápsula para tipo de venta (`Contado` / `Crédito`) y selector de cliente en pastilla modal con búsqueda instantánea.
* **Control de Cantidades con Stepper Táctil:** Operación de bultos y unidades mediante `<Stepper />` ergonómico con botones táctiles de 44px o teclado directo, erradicando inputs de texto manuales propensos a error.
* **Resumen Financiero Vivo:** Desglose transparente e inmutable de subtotal, descuento manual, IVA contenido e importe total en USD referencial y bolívares a la tasa vigente.

#### 3. Cobranzas, Conciliación y Cierre de Caja (`/cobros`)
* **Navegación Segmentada en Pestañas:** Transición instantánea entre *Por Cobrar*, *Historial*, *Conciliación Masiva* y *Cierre de Caja* mediante pestañas fluidas.
* **Modal de Registro de Cobro Estilo Fintech:**
  * Importe dominante en display Hero con conmutador USD / VES en cápsula superior.
  * Selector de cuenta receptora o caja física en pastilla interactiva.
  * Fila de chips táctiles para selección de método de pago (`Efectivo`, `Transferencia`, `Pago Móvil`, `Billetera`) y fecha de abono.
  * Teclado numérico táctil de 4 columnas en el tercio inferior con tecla de confirmación directa `[ ✓ ]`.
* **Conciliación en Lote y Arqueo:** Selección rápida de cobros mediante casillas de verificación táctiles y panel de cuadre con botón de verificación en un toque.

#### 4. Directorio y Alta de Clientes (`/clientes`, `/clientes/nuevo`)
* **Tarjetas de Cliente Compactas:** Estado financiero visible en pastillas de color semántico (`Al día`, `Por Vencer`, `Vencido`, `Billetera a Favor`), teléfono táctil con acceso directo a llamada o WhatsApp.
* **Alta Ergonómica Anti-Monolítica:** Captura de datos en filas compactas clave-valor (`CompactFieldRow`), chips horizontales para asignación de zona comercial y pastillas para límites de crédito predefinidos.

#### 5. Flujo de Efectivo Multi-Caja (`/mas/flujo-efectivo`)
* **Selector Horizontal de Cuentas:** Carrusel de pastillas para conmutar entre cajas físicas (USD/VES) y cuentas bancarias, con visualización de saldo en tiempo real.
* **Modal de Movimiento de Tesorería:** Estructura Fintech de un toque con teclado numérico para registrar ingresos y egresos, asignando categorías operativas mediante carrusel de chips (`AttributeChipRow`).

#### 6. Nóminas Híbridas y Comisiones (`/mas/nominas`)
* **Selector de Ciclo Quincenal:** Pastillas de selección rápida de período activo e histórico.
* **Desglose Transparente de Liquidación:** Tarjetas resumen organizadas en filas clave-valor horizontales con desglose de salario base, comisiones por cobranza y ventas, y retención automática de anticipos.
* **Dispersión y Asiento Automático:** Confirmación de pago con retroalimentación inmediata y generación sincronizada del comprobante de egreso en el Flujo de Efectivo.

---

### 13.3 Gobernanza y Adherencia Técnica al Sistema de Diseño

Toda implementación visual en el frontend debe ceñirse estrictamente a las especificaciones y APIs de componentes detalladas en [`DESIGN.md`](../../DESIGN.md). Ningún componente visual nuevo puede crearse sin cumplir los estándares de atomización, tokens semánticos y reglas de composición aquí descritos.

---

## 14. Glosario de Términos de Negocio

* **Base Gravada:** Importe del pedido tras deducir los descuentos manuales otorgados, sobre el cual se desglosa el IVA contenido.
* **Billetera de Cliente (Saldo a Favor):** Cuenta de haberes en USD a favor del comerciante generada por cobros que exceden el saldo del pedido, utilizable como medio de pago en futuras compras o deudas vigentes.
* **BPP (Índice de Recaudación por Cohorte):** Indicador porcentual de eficiencia de cobro que divide los dólares recuperados a la fecha de corte entre el total facturado de la cohorte entregada.
* **Ceguera Monetaria del Promotor:** Principio de diseño donde el usuario con rol promotor carece de acceso a visualización de dólares, bolívares, estados de cuenta detallados o cobros de sus clientes.
* **Contado Comercial:** Modalidad de venta con precio preferencial sujeta a liquidación total en un plazo perentorio de 3 días desde la entrega física.
* **Crédito de Ruta:** Financiamiento comercial de mercadería otorgado al cliente con plazo estándar de 15 días continuos.
* **Morosidad Crítica (+21 días):** Estado en el que incurre un pedido que excede los 6 días de gracia posteriores a su vencimiento de 15 días, activando el recargo del 16% y habilitando la cobranza externa.
* **Parte Contenida de IVA:** Método de cálculo tributario en el que el impuesto ya forma parte integral del precio unitario de venta y se desglosa matemáticamente dividiendo entre $(1 + \text{alícuota})$.
* **Server-Authority:** Principio arquitectónico por el cual las cifras monetarias, saldos y estados de deuda son computados exclusivamente por la lógica central del servidor, rechazando cálculos provenientes del cliente.
* **Van Stock (Inventario Rodante):** Existencias físicas de mercadería que se transportan en los vehículos de los supervisores bajo la modalidad de consignación operativa.
