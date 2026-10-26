# Backend Schema

> **Fuente de verdad** sobre esquema y seguridad. Si otro documento difiere, manda este.
> Decisiones transversales en `DECISIONES.md`.

## Tablas Principales

### profiles
| Campo | Tipo | PK |
|-------|------|-----|
| `id` | UUID | ✅ |
| `role` | ENUM | ✅ (`promotor`, `supervisor`, `cobrador`, `admin`, `owner`) |
| `name` | VARCHAR | ✅ |
| `phone` | VARCHAR | ✅ |
| `email` | VARCHAR | ✅ | Correo de acceso del usuario |
| `created_at` | TIMESTAMP | ✅ |
| `updated_at` | TIMESTAMP | ✅ |

### estados
| Campo | Tipo | PK | Descripción |
|-------|------|----|-------------|
| `id` | UUID | ✅ | PK |
| `nombre` | VARCHAR | ✅ | Estado (solo Carabobo y Aragua) |
| `created_at` | TIMESTAMP | ✅ | |
| `updated_at` | TIMESTAMP | ✅ | |

### municipios
| Campo | Tipo | PK | Descripción |
|-------|------|----|-------------|
| `id` | UUID | ✅ | PK |
| `estado_id` | UUID | ✅ | FK → estados.id |
| `nombre` | VARCHAR | ✅ | Municipio |
| `created_at` | TIMESTAMP | ✅ | |
| `updated_at` | TIMESTAMP | ✅ | |

### zonas
| Campo | Tipo | PK | Descripción |
|-------|------|----|-------------|
| `id` | UUID | ✅ | PK |
| `municipio_id` | UUID | ❌ | FK → municipios.id (jerarquía geográfica) |
| `nombre` | VARCHAR | ✅ | Nombre de la zona (agrupación de clientes) |
| `descripcion` | TEXT | ❌ | Detalle |
| `created_at` | TIMESTAMP | ✅ | |
| `updated_at` | TIMESTAMP | ✅ | |

### clientes
| Campo | Tipo | PK | Descripción |
|-------|------|-----|-------------|
| `id` | UUID | ✅ | PK (generado en cliente si offline) |
| `user_id` | UUID | ✅ | FK → profiles.id (quien capturó) |
| `nombre` | VARCHAR | ✅ | |
| `telefono` | VARCHAR | ✅ | |
| `cedula_tipo` | ENUM | ✅ | `V` (venezolano), `E` (extranjero), `J` (jurídico), `P` (pasaporte) |
| `cedula_numero` | VARCHAR | ✅ | Solo dígitos |
| `direccion` | TEXT | ✅ | |
| `latitud` | DECIMAL(10,7) | ✅ | Ubicación (GPS o manual) |
| `longitud` | DECIMAL(10,7) | ✅ | Ubicación (GPS o manual) |
| `ubicacion_fuente` | ENUM | ✅ | `gps`, `manual` |
| `zona_id` | UUID | ❌ | FK → zonas.id |
| `limite_credito` | NUMERIC | ✅ | Configurable por admin (por defecto 40 × precio de venta a crédito) |
| `score_crediticio` | NUMERIC | ❌ | **Automático** derivado del comportamiento (caché para reporting); nullable |
| `consentimiento` | BOOLEAN | ✅ | Consentimiento de tratamiento de datos (PII) |
| `activo` | BOOLEAN | ✅ | `false` tras 7 días sin pedidos (pg_cron) |
| `foto_fachada` | UUID | ❌ | Ruta del archivo en Storage (opcional) |
| `foto_cliente` | UUID | ❌ | Ruta del archivo en Storage (opcional) |
| `foto_identidad` | UUID | ❌ | Doc ID **frontal** en Storage (opcional) |
| `version` | INTEGER | ✅ | Concurrencia para sync offline |
| `deleted_at` | TIMESTAMP | ❌ | Soft-delete |
| `created_at` | TIMESTAMP | ✅ | |
| `updated_at` | TIMESTAMP | ✅ | |

### pedidos
| Campo | Tipo | PK | Valores permitidos |
|-------|------|-----|-------------------|
| `id` | UUID | ✅ | PK (generado en cliente si offline) |
| `cliente_id` | UUID | ✅ | - |
| `producto` | VARCHAR | ✅ | "Galletas Trigo de Oro 90g" |
| `cantidad` | INTEGER | ✅ | **Variable** (entero > 0) |
| `tipo_venta` | ENUM | ✅ | `credito`, `contado` (un contado impago pasa a `credito` al vencer la ventana de 3 días — ADR-30) |
| `tipo_venta_original` | ENUM | ❌ | `credito`, `contado`; se llena al convertir un contado impago (ADR-30) |
| `convertido_a_credito_at` | TIMESTAMP | ❌ | Momento de la conversión contado→crédito (ADR-30) |
| `precio_unitario_usd` | NUMERIC(14,2) | ✅ | Del config global según `tipo_venta`; **editable por pedido** |
| `subtotal_usd` | NUMERIC(14,2) | ✅ | `precio_unitario_usd × cantidad` (server-authority) |
| `estado` | ENUM | ✅ | `captado`, `evaluado`, `rechazado`, `entregado`, `cancelado`, `pagado_parcial`, `pagado_total`, `devuelto` |
| `motivo_rechazo` | TEXT | ❌ | Motivo del rechazo por parte del cliente (sin foto) |
| `supervisor_id` | UUID | ❌ | Sugerido al captar; **confirmado/reasignado** al evaluar. Al entregar identifica a **quien entregó** (ADR-32) |
| `promotor_id` | UUID | ✅ | Quien captó. Owner/admin deben elegirlo; los demás roles se atribuyen a sí mismos (ADR-32) |
| `cobrador_asignado_id` | UUID | ❌ | FK → profiles.id (cobrador). **Solo se asigna manualmente cuando `deuda_estado = 'vencido'`** (ADR-25); define la cartera del cobrador |
| `tasa_bcv` | NUMERIC | ✅ | Tasa VES/USD de referencia al crear el pedido |
| `descuento_usd` | NUMERIC(14,2) | ✅ | Descuento **manual** por pago en USD (0 si no aplica); se resta del total (ADR-26) |
| `iva_pct` | NUMERIC(5,2) | ✅ | IVA (%) configurable/editable por pedido (0 = exento); el precio unitario **ya incluye** IVA (ADR-26) |
| `iva_usd` | NUMERIC(14,2) | ✅ | `max(0, subtotal_usd − descuento_usd) × iva_pct / (100 + iva_pct)` — parte contenida, solo desglose (server-authority, ADR-26) |
| `recargo_mora_usd` | NUMERIC(14,2) | ✅ | **16% único** al cumplir **15 días vencido** con saldo (`recargo_mora_pct`, `dias_mora`), sobre el total sin recargo (no sobre el saldo); 0 si no aplica (ADR-18) |
| `monto_total_usd` | NUMERIC(14,2) | ✅ | Total a cancelar: `max(0, subtotal_usd − descuento_usd) + recargo_mora_usd` (server-authority, ADR-26) |
| `monto_pagado_usd` | NUMERIC(14,2) | ✅ | Derivado: `SUM(cobros.monto_usd)` (recalculado en servidor) |
| `deuda_estado` | ENUM | ✅ | `pendiente`, `pagando`, `vencido`, `pagado` (server-authority) |
| `dias_credito` | INTEGER | ✅ | Plazo en días; 15 por defecto para crédito y para contado convertido (flexible) |
| `fecha_vencimiento` | TIMESTAMP | ✅ | `fecha_entrega + dias_credito`; contado impago convertido = entrega + 15 |
| `fecha_pedido` | TIMESTAMP | ✅ | |
| `fecha_entrega` | TIMESTAMP | ❌ | |
| `version` | INTEGER | ✅ | Concurrencia para sync offline |
| `deleted_at` | TIMESTAMP | ❌ | Soft-delete |
| `created_at` | TIMESTAMP | ✅ | |
| `updated_at` | TIMESTAMP | ✅ | |

> **Saldo:** `saldo_usd = max(0, monto_total_usd − monto_pagado_usd)` (derivado, no almacenado). El descuento ya está incluido en `monto_total_usd`.

### pedidos_historial
| Campo | Tipo | PK | Descripción |
|-------|------|-----|-------------|
| `id` | UUID | ✅ | PK |
| `pedido_id` | UUID | ✅ | FK → pedidos.id |
| `estado_anterior` | ENUM | ❌ | Estado previo |
| `estado_nuevo` | ENUM | ✅ | Estado resultante |
| `motivo` | TEXT | ❌ | Detalle (ej. motivo de rechazo/cancelación) |
| `cambiado_por` | UUID | ✅ | FK → profiles.id |
| `created_at` | TIMESTAMP | ✅ | Auditoría de transiciones |

### cobros
| Campo | Tipo | PK | Valores permitidos |
|-------|------|-----|-------------------|
| `id` | UUID | ✅ | PK (generado en cliente si offline) |
| `pedido_id` | UUID | ✅ | - |
| `cliente_id` | UUID | ✅ | - |
| `registrado_por` | UUID | ✅ | Operador que digitó el pago (auditoría; no cambia al corregir atribución) |
| `supervisor_id` | UUID | ❌ | Supervisor que cobró realmente, si aplica |
| `cobrador_id` | UUID | ❌ | Cobrador que cobró realmente, si aplica. Prioridad de lectura sobre `supervisor_id` y `registrado_por` (ADR-32) |
| `monto` | NUMERIC(14,2) | ✅ | Valor pagado en su moneda original |
| `moneda` | ENUM | ✅ | `VES`, `USD` |
| `tasa_aplicada` | NUMERIC(18,6) | ✅ | Tasa VES/USD al registrar el pago |
| `monto_usd` | NUMERIC(14,2) | ✅ | Equivalente normalizado en USD (= `monto` si `moneda='USD'`) |
| `metodo_pago` | VARCHAR | ✅ | `efectivo_bs`, `efectivo_usd`, `zelle`, `binance`, `pago_movil`, `transferencia` |
| `numero_transaccion` | VARCHAR | ❌ | **Solo dígitos, mínimo 6**; obligatorio en zelle/pago_movil/transferencia/binance; `NULL` en efectivo (ADR-24) |
| `banco_emisor` | VARCHAR | ❌ | Solo VES con método con banco (pago_movil/transferencia, obligatorio); `NULL` en efectivo/USD (ADR-23/ADR-24) |
| `verificado` | BOOLEAN | ✅ | Verificación manual (constatación en banco); `false` al crear; al editar se invalida y el editor puede re-marcarlo (ADR-27) |
| `verificado_por` | UUID | ❌ | FK → profiles.id (solo `owner`/`admin`) |
| `verificado_at` | TIMESTAMP | ❌ | |
| `editado_por` | UUID | ❌ | FK → profiles.id (solo `owner`/`admin`); auditoría de edición |
| `editado_en` | TIMESTAMP | ❌ | Auditoría de edición |
| `deleted_at` | TIMESTAMP | ❌ | Soft-delete (solo `owner`/`admin`, ADR-27) |
| `fecha_cobro` | TIMESTAMP | ✅ | |
| `created_at` | TIMESTAMP | ✅ | |
| `updated_at` | TIMESTAMP | ✅ | |

> `cobros` es **append-only para todos los roles excepto `owner`/`admin`** (ADR-24, ADR-27): ellos pueden editar con auditoría (`editado_por`/`editado_en`) y **borrar con soft-delete** (`deleted_at`), y editar **invalida la verificación** (re-aplicable al editar). Los demás roles registran un movimiento nuevo. **Anti-duplicados:** mismo `numero_transaccion` + `banco_emisor` (NULL = NULL) + día de `fecha_cobro` + `monto` + `moneda` ⇒ rechazado.

### visitas_programadas
| Campo | Tipo | PK | Valores permitidos |
|-------|------|-----|-------------------|
| `id` | UUID | ✅ | PK (generado en cliente si offline) |
| `pedido_id` | UUID | ❌ | Opcional: la visita puede ser directa al cliente |
| `cliente_id` | UUID | ✅ | Cliente a visitar |
| `fecha_programada` | TIMESTAMP | ✅ | - |
| `incluye_cobro` | BOOLEAN | ✅ | Acción combinable en la misma visita |
| `incluye_cambio` | BOOLEAN | ✅ | Acción combinable |
| `incluye_devolucion` | BOOLEAN | ✅ | Acción combinable |
| `estado` | ENUM | ✅ | `programada`, `completada`, `cancelada` |
| `pluscode` | VARCHAR | ✅ | Código geográfico para Optiroute |
| `notas` | TEXT | ❌ | Comentarios adicionales |
| `version` | INTEGER | ✅ | Concurrencia para sync offline |
| `deleted_at` | TIMESTAMP | ❌ | Soft-delete |
| `created_at` | TIMESTAMP | ✅ | |
| `updated_at` | TIMESTAMP | ✅ | |

### recompensas
| Campo | Tipo | PK | Valores permitidos |
|-------|------|-----|-------------------|
| `id` | UUID | ✅ | PK |
| `tipo` | ENUM | ✅ | `unidades_vendidas`, `asistencia`, `pedidos_viejos`, `volumen_cobrado` |
| `beneficiario_id` | UUID | ✅ | FK → profiles.id |
| `valor_puntos` | INTEGER | ✅ | Cantidad de puntos/recompensa |
| `condicion` | JSONB | ✅ | Detalle condición (ej: `{unidades: 50}`, `{dias_inactivo: 7}`) |
| `origen` | JSONB | ❌ | Evento que la generó (ej: `{pedido_id}`, `{cobro_id}`, `{periodo}`) |
| `fecha_otorgada` | TIMESTAMP | ✅ | |
| `created_at` | TIMESTAMP | ✅ | |
| `updated_at` | TIMESTAMP | ✅ | |

### kpis_diarios
| Campo | Tipo | PK | Valores permitidos |
|-------|------|-----|-------------------|
| `id` | UUID | ✅ | PK |
| `fecha` | DATE | ✅ | Día calendario |
| `user_id` | UUID | ❌ | Persona dueña del KPI (NULL = agregado global); permite US-5.2/US-5.3 |
| `tipo_kpi` | ENUM | ✅ | `ventas`, `cobranza`, `clientes_nuevos`, `asistencia`, `cartera_vencida`, `devoluciones`, `eficiencia_ruta`, `bpp` |
| `valor` | NUMERIC | ✅ | Valor numérico |
| `rol_origen` | ENUM | ✅ | `promotor`, `supervisor`, `cobrador`, `admin`, `owner` |
| `detalle` | JSONB | ❌ | Contexto adicional |
| `created_at` | TIMESTAMP | ✅ | |
| `updated_at` | TIMESTAMP | ✅ | |

> **Tiempo real (ADR-14):** funciones/triggers `AFTER INSERT/UPDATE` en `pedidos` y `cobros` actualizan las filas correspondientes de `kpis_diarios`. El cliente se suscribe vía Supabase Realtime. **Asistencia** se deriva de pedidos (día con ≥ 1 pedido). **BPP (ADR-31):** se calcula por cohorte de `fecha_entrega` y se guarda como snapshot en `detalle` (rango, corte, modo base/total, dimensión cobrador/supervisor, pedidos, facturado, cobrado, índice de recaudación, ticket promedio, tasa de cobro a tiempo, recuperación posterior, recaudado Bs/USD, % verificado); no es un acumulado diario simple. La atribución de cobros sigue ADR-32.

### stock_vehiculo
| Campo | Tipo | PK | Valores permitidos |
|-------|------|-----|-------------------|
| `id` | UUID | ✅ | PK (generado en cliente si offline) |
| `supervisor_id` | UUID | ✅ | Dueño del stock |
| `producto` | VARCHAR | ✅ | "Galletas Trigo de Oro 90g" |
| `tipo_movimiento` | ENUM | ✅ | `carga`, `entrega`, `devolucion`, `ajuste`, `descarga`, `transferencia` |
| `cantidad` | INTEGER | ✅ | Positivo/negativo según movimiento |
| `pedido_id` | UUID | ❌ | Si deriva de un pedido |
| `notas` | TEXT | ❌ | Observaciones |
| `version` | INTEGER | ✅ | Concurrencia para sync offline |
| `deleted_at` | TIMESTAMP | ❌ | Soft-delete |
| `created_at` | TIMESTAMP | ✅ | |
| `updated_at` | TIMESTAMP | ✅ | |

### devoluciones
| Campo | Tipo | PK | Valores permitidos |
|-------|------|-----|-------------------|
| `id` | UUID | ✅ | PK (generado en cliente si offline) |
| `pedido_id` | UUID | ✅ | - |
| `cliente_id` | UUID | ✅ | - |
| `registrado_por` | UUID | ✅ | - |
| `cantidad` | INTEGER | ✅ | Unidades devueltas |
| `motivo` | ENUM | ✅ | `dano`, `rechazo`, `cambio`, `otro` |
| `ajusta_stock` | BOOLEAN | ✅ | Si reintegra stock al vehículo |
| `ajusta_deuda` | BOOLEAN | ✅ | Si reduce el monto adeudado |
| `monto_ajuste_usd` | NUMERIC(14,2) | ✅ | Monto del ajuste contable (USD) |
| `fecha` | TIMESTAMP | ✅ | |
| `version` | INTEGER | ✅ | Concurrencia para sync offline |
| `deleted_at` | TIMESTAMP | ❌ | Soft-delete |
| `created_at` | TIMESTAMP | ✅ | |
| `updated_at` | TIMESTAMP | ✅ | |

> Una devolución **parcial** solo genera el registro y los ajustes; `estado` pasa a `devuelto` únicamente cuando la devolución es **total**.

### tasas_cambio
| Campo | Tipo | PK | Valores permitidos |
|-------|------|-----|-------------------|
| `id` | UUID | ✅ | PK |
| `fecha` | DATE | ✅ | Vigencia |
| `moneda_origen` | ENUM | ✅ | `USD` |
| `moneda_destino` | ENUM | ✅ | `VES` |
| `tasa` | NUMERIC(18,6) | ✅ | Valor de conversión |
| `fuente` | VARCHAR | ✅ | `BCV` |
| `created_at` | TIMESTAMP | ✅ | |

### configuracion
| Campo | Tipo | PK | Valores permitidos |
|-------|------|-----|-------------------|
| `id` | UUID | ✅ | PK |
| `clave` | VARCHAR | ✅ | Única (ej: `precio_unitario_credito`, `precio_unitario_contado`, `iva_pct`, `recargo_mora_pct`, `dias_mora`, `ventana_contado_dias`, `limite_credito_unidades`, `descuento_usd_pct`, `plazo_credito_default`) |
| `valor` | JSONB | ✅ | Valor del parámetro |
| `descripcion` | TEXT | ❌ | Detalle |
| `updated_by` | UUID | ❌ | FK → profiles.id |
| `created_at` | TIMESTAMP | ✅ | |
| `updated_at` | TIMESTAMP | ✅ | |

### nominas
| Campo | Tipo | PK | Valores permitidos |
|-------|------|-----|-------------------|
| `id` | UUID | ✅ | PK |
| `usuario_id` | UUID | ✅ | FK → profiles.id |
| `periodo` | DATE | ✅ | Período liquidado |
| `monto` | NUMERIC | ✅ | Monto pagado |
| `moneda` | ENUM | ✅ | `VES`, `USD` |
| `estado` | ENUM | ✅ | `pendiente`, `pagada` |
| `pagado_por` | UUID | ❌ | FK → profiles.id |
| `fecha_pago` | TIMESTAMP | ❌ | |
| `created_at` | TIMESTAMP | ✅ | |
| `updated_at` | TIMESTAMP | ✅ | |

## Relaciones

- profiles 1:N clientes (`user_id` = capturador)
- zonas 1:N clientes
- profiles 1:N pedidos (`promotor_id`, `supervisor_id`, `cobrador_asignado_id`)
- clientes 1:N pedidos
- pedidos 1:N cobros
- pedidos 1:N pedidos_historial
- pedidos 1:N devoluciones
- pedidos 1:N visitas_programadas
- pedidos 1:N stock_vehiculo
- profiles 1:N stock_vehiculo
- profiles 1:N recompensas
- profiles 1:N kpis_diarios
- profiles 1:N nominas
- profiles 1:N configuracion (`updated_by`)

## Índices Críticos para Performance Offline

```sql
-- Pedidos
CREATE INDEX idx_pedidos_estado ON pedidos(estado);
CREATE INDEX idx_pedidos_cliente ON pedidos(cliente_id);
CREATE INDEX idx_pedidos_supervisor ON pedidos(supervisor_id);
CREATE INDEX idx_pedidos_promotor ON pedidos(promotor_id);          -- captador / filtros
CREATE INDEX idx_pedidos_cobrador ON pedidos(cobrador_asignado_id) WHERE deuda_estado = 'vencido';
CREATE INDEX idx_pedidos_vencimiento ON pedidos(fecha_vencimiento) WHERE deuda_estado <> 'pagado';
CREATE INDEX idx_pedidos_entrega ON pedidos(fecha_entrega) WHERE fecha_entrega IS NOT NULL; -- cohortes BPP (incluye pagados/devueltos)
CREATE INDEX idx_pedidos_updated ON pedidos(updated_at);            -- delta-sync (incluye borrados)

-- Cobros
CREATE INDEX idx_cobros_pedido ON cobros(pedido_id);
CREATE INDEX idx_cobros_cliente ON cobros(cliente_id);
CREATE INDEX idx_cobros_fecha ON cobros(fecha_cobro);               -- resúmenes por período
CREATE INDEX idx_cobros_registrado_por ON cobros(registrado_por);   -- auditoría: quién digitó el cobro
CREATE INDEX idx_cobros_cobrador ON cobros(cobrador_id) WHERE cobrador_id IS NOT NULL; -- cobranza real / BPP
CREATE INDEX idx_cobros_supervisor ON cobros(supervisor_id) WHERE supervisor_id IS NOT NULL; -- cobranza real / BPP
CREATE INDEX idx_cobros_metodo_usd ON cobros(metodo_pago) WHERE metodo_pago = 'efectivo_usd';
CREATE INDEX idx_cobros_transaccion ON cobros(numero_transaccion, banco_emisor) WHERE numero_transaccion IS NOT NULL;  -- anti-duplicados

-- Clientes (RLS filtra por capturador; cartera del cobrador se resuelve vía pedidos vencidos)
CREATE INDEX idx_clientes_user ON clientes(user_id);
CREATE INDEX idx_clientes_zona ON clientes(zona_id);
CREATE INDEX idx_clientes_updated ON clientes(updated_at);

-- Otras tablas sincronizables (delta-sync)
CREATE INDEX idx_stock_supervisor ON stock_vehiculo(supervisor_id);
CREATE INDEX idx_stock_updated ON stock_vehiculo(updated_at);
CREATE INDEX idx_devoluciones_pedido ON devoluciones(pedido_id);
CREATE INDEX idx_devoluciones_updated ON devoluciones(updated_at);
CREATE INDEX idx_visitas_updated ON visitas_programadas(updated_at);

-- Tasas vigentes
CREATE INDEX idx_tasas_fecha ON tasas_cambio(fecha DESC);
```

> Los índices `updated_at` permiten el delta-sync **incluyendo registros borrados** (no usar índice parcial `WHERE deleted_at IS NULL`).

## Políticas de Seguridad (Row Level Security)

> **Arquitectura (ADR-01):** el backend usa `service_role` (bypassa RLS) y aplica permisos de negocio en middleware Express. RLS se mantiene habilitado como **red de seguridad** para Supabase Realtime, Storage y cualquier acceso directo del cliente con JWT de usuario.
> En Supabase el rol Postgres para usuarios autenticados es `authenticated`. El rol de negocio se resuelve con `app_current_role()` (evita colisión con la palabra reservada SQL `CURRENT_ROLE`).

```sql
-- Habilitar RLS en todas las tablas
ALTER TABLE profiles, zonas, clientes, pedidos, pedidos_historial, cobros, visitas_programadas,
  recompensas, kpis_diarios, stock_vehiculo, devoluciones, tasas_cambio, configuracion, nominas
  ENABLE ROW LEVEL SECURITY;

-- Helper: rol de negocio del usuario autenticado
CREATE OR REPLACE FUNCTION public.app_current_role()
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$;

-- Helper: ¿el cliente tiene deudas vencidas a cargo del usuario actual? (cartera del cobrador, ADR-25)
CREATE OR REPLACE FUNCTION public.is_my_client(p_cliente uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.pedidos p
    WHERE p.cliente_id = p_cliente
      AND p.cobrador_asignado_id = auth.uid()
      AND p.deuda_estado = 'vencido'
      AND p.deleted_at IS NULL
  );
$$;
```

### profiles
```sql
-- Cada usuario lee su propio perfil; admin/owner leen todos
CREATE POLICY "profiles_read_self" ON profiles
FOR SELECT TO authenticated
USING (id = auth.uid() OR app_current_role() IN ('admin', 'owner'));

-- Gestión de perfiles: admin/owner
CREATE POLICY "admins_manage_profiles" ON profiles
FOR ALL TO authenticated
USING (app_current_role() IN ('admin', 'owner'))
WITH CHECK (app_current_role() IN ('admin', 'owner'));
```

### zonas
```sql
CREATE POLICY "zonas_read" ON zonas
FOR SELECT TO authenticated USING (true);
CREATE POLICY "staff_manage_zonas" ON zonas
FOR ALL TO authenticated
USING (app_current_role() IN ('supervisor', 'admin', 'owner'))
WITH CHECK (app_current_role() IN ('supervisor', 'admin', 'owner'));
```

### clientes
```sql
-- Lectura: promotor sus capturados; cobrador sus clientes con deuda vencida asignada; supervisor/admin/owner todos
CREATE POLICY "clientes_read_by_role" ON clientes
FOR SELECT TO authenticated
USING (
  app_current_role() IN ('supervisor', 'admin', 'owner')
  OR (app_current_role() = 'promotor' AND user_id = auth.uid())
  OR (app_current_role() = 'cobrador' AND is_my_client(id))
);

-- Inserción: promotor a su nombre; supervisor/admin/owner cualquiera
CREATE POLICY "clientes_insert_by_role" ON clientes
FOR INSERT TO authenticated
WITH CHECK (
  app_current_role() IN ('supervisor', 'admin', 'owner')
  OR (app_current_role() = 'promotor' AND user_id = auth.uid())
);

-- Actualización: supervisor/admin/owner; promotor sus propios capturados
CREATE POLICY "clientes_update_by_role" ON clientes
FOR UPDATE TO authenticated
USING (
  app_current_role() IN ('supervisor', 'admin', 'owner')
  OR (app_current_role() = 'promotor' AND user_id = auth.uid())
)
WITH CHECK (
  app_current_role() IN ('supervisor', 'admin', 'owner')
  OR (app_current_role() = 'promotor' AND user_id = auth.uid())
);

-- Borrado físico solo admin/owner (soft-delete vía UPDATE)
CREATE POLICY "clientes_delete_admin" ON clientes
FOR DELETE TO authenticated
USING (app_current_role() IN ('admin', 'owner'));
```

### pedidos
```sql
-- Lectura: promotor los suyos; cobrador sus deudas vencidas asignadas (ADR-25); staff todos
CREATE POLICY "pedidos_read_by_role" ON pedidos
FOR SELECT TO authenticated
USING (
  app_current_role() IN ('supervisor', 'admin', 'owner')
  OR (app_current_role() = 'promotor' AND promotor_id = auth.uid())
  OR (app_current_role() = 'cobrador' AND cobrador_asignado_id = auth.uid() AND deuda_estado = 'vencido')
);

-- Inserción: promotor (a su nombre) y staff
CREATE POLICY "pedidos_insert_by_role" ON pedidos
FOR INSERT TO authenticated
WITH CHECK (
  app_current_role() IN ('supervisor', 'cobrador', 'admin', 'owner')
  OR (app_current_role() = 'promotor' AND promotor_id = auth.uid())
);

-- Actualización: evaluación/entrega/flujo por staff; promotor sobre los suyos
CREATE POLICY "pedidos_update_by_role" ON pedidos
FOR UPDATE TO authenticated
USING (
  app_current_role() IN ('supervisor', 'cobrador', 'admin', 'owner')
  OR (app_current_role() = 'promotor' AND promotor_id = auth.uid())
)
WITH CHECK (
  app_current_role() IN ('supervisor', 'cobrador', 'admin', 'owner')
  OR (app_current_role() = 'promotor' AND promotor_id = auth.uid())
);

CREATE POLICY "pedidos_delete_admin" ON pedidos
FOR DELETE TO authenticated
USING (app_current_role() IN ('admin', 'owner'));
```

### pedidos_historial
```sql
CREATE POLICY "historial_read_by_role" ON pedidos_historial
FOR SELECT TO authenticated
USING (
  app_current_role() IN ('supervisor', 'admin', 'owner')
  OR EXISTS (
    SELECT 1 FROM pedidos p
    WHERE p.id = pedidos_historial.pedido_id
      AND (p.promotor_id = auth.uid() OR is_my_client(p.cliente_id))
  )
);
CREATE POLICY "historial_insert_staff" ON pedidos_historial
FOR INSERT TO authenticated
WITH CHECK (app_current_role() IN ('supervisor', 'cobrador', 'admin', 'owner'));
```

### cobros (append-only salvo edición/borrado owner/admin)
```sql
-- Lectura: staff; cobrador solo de sus clientes con deuda vencida asignada; promotor NO
CREATE POLICY "cobros_read_by_role" ON cobros
FOR SELECT TO authenticated
USING (
  app_current_role() IN ('supervisor', 'admin', 'owner')
  OR (app_current_role() = 'cobrador' AND is_my_client(cliente_id))
);
-- Inserción: staff; cobrador solo a clientes de su cartera
CREATE POLICY "cobros_insert_by_role" ON cobros
FOR INSERT TO authenticated
WITH CHECK (
  app_current_role() IN ('supervisor', 'admin', 'owner')
  OR (app_current_role() = 'cobrador' AND is_my_client(cliente_id))
);
-- Edición/verificación/borrado lógico: solo owner/admin (ADR-24, ADR-27); la API exige editado_por,
-- resetea verificación al editar y marca deleted_at al borrar. Nunca DELETE físico.
CREATE POLICY "cobros_update_owner_admin" ON cobros
FOR UPDATE TO authenticated
USING (app_current_role() IN ('owner', 'admin'))
WITH CHECK (app_current_role() IN ('owner', 'admin'));
-- Sin policy de DELETE: los pagos no se borran físicamente (soft-delete vía UPDATE deleted_at)
```

### visitas_programadas
```sql
CREATE POLICY "visitas_read_by_role" ON visitas_programadas
FOR SELECT TO authenticated
USING (
  app_current_role() IN ('supervisor', 'admin', 'owner')
  OR (app_current_role() = 'cobrador' AND is_my_client(cliente_id))
);
CREATE POLICY "staff_manage_visitas" ON visitas_programadas
FOR ALL TO authenticated
USING (app_current_role() IN ('supervisor', 'cobrador', 'admin', 'owner'))
WITH CHECK (app_current_role() IN ('supervisor', 'cobrador', 'admin', 'owner'));
```

### recompensas
```sql
CREATE POLICY "recompensas_read_by_role" ON recompensas
FOR SELECT TO authenticated
USING (
  app_current_role() IN ('supervisor', 'admin', 'owner')
  OR beneficiario_id = auth.uid()
);
CREATE POLICY "admin_manage_recompensas" ON recompensas
FOR ALL TO authenticated
USING (app_current_role() IN ('admin', 'owner'))
WITH CHECK (app_current_role() IN ('admin', 'owner'));
```

### kpis_diarios
```sql
CREATE POLICY "kpis_read_by_role" ON kpis_diarios
FOR SELECT TO authenticated
USING (
  app_current_role() IN ('admin', 'owner')
  OR user_id = auth.uid()
  OR (app_current_role() = 'supervisor' AND rol_origen IN ('supervisor', 'cobrador', 'promotor'))
);
CREATE POLICY "admin_manage_kpis" ON kpis_diarios
FOR ALL TO authenticated
USING (app_current_role() IN ('admin', 'owner'))
WITH CHECK (app_current_role() IN ('admin', 'owner'));
```

### stock_vehiculo
```sql
CREATE POLICY "stock_by_role" ON stock_vehiculo
FOR ALL TO authenticated
USING (
  app_current_role() IN ('admin', 'owner')
  OR (app_current_role() = 'supervisor' AND supervisor_id = auth.uid())
  OR app_current_role() = 'cobrador'   -- lectura para registrar entregas/devoluciones
)
WITH CHECK (
  app_current_role() IN ('admin', 'owner')
  OR (app_current_role() = 'supervisor' AND supervisor_id = auth.uid())
);
```

### devoluciones
```sql
CREATE POLICY "staff_manage_devoluciones" ON devoluciones
FOR ALL TO authenticated
USING (
  app_current_role() IN ('supervisor', 'admin', 'owner')
  OR (app_current_role() = 'cobrador' AND is_my_client(cliente_id))
)
WITH CHECK (
  app_current_role() IN ('supervisor', 'admin', 'owner')
  OR (app_current_role() = 'cobrador' AND is_my_client(cliente_id))
);
```

### tasas_cambio
```sql
CREATE POLICY "read_tasas" ON tasas_cambio
FOR SELECT TO authenticated USING (true);
CREATE POLICY "admin_write_tasas" ON tasas_cambio
FOR ALL TO authenticated
USING (app_current_role() IN ('admin', 'owner'))
WITH CHECK (app_current_role() IN ('admin', 'owner'));
```

### configuracion
```sql
CREATE POLICY "read_config" ON configuracion
FOR SELECT TO authenticated
USING (app_current_role() IN ('supervisor', 'cobrador', 'admin', 'owner'));
CREATE POLICY "admin_write_config" ON configuracion
FOR ALL TO authenticated
USING (app_current_role() IN ('admin', 'owner'))
WITH CHECK (app_current_role() IN ('admin', 'owner'));
```

### nominas
```sql
CREATE POLICY "nominas_by_role" ON nominas
FOR SELECT TO authenticated
USING (app_current_role() IN ('admin', 'owner') OR usuario_id = auth.uid());
CREATE POLICY "admin_manage_nominas" ON nominas
FOR ALL TO authenticated
USING (app_current_role() IN ('admin', 'owner'))
WITH CHECK (app_current_role() IN ('admin', 'owner'));
```

## Multi-moneda, IVA y Descuentos USD

- **Moneda referencial: USD.** Precios y saldos se almacenan en USD.
- **Desglose del pedido** (ADR-26, precio con IVA incluido): `subtotal_usd = precio_unitario_usd × cantidad`; `base_gravada = max(0, subtotal_usd − descuento_usd)`; `iva_usd = base_gravada × iva_pct / (100 + iva_pct)` (parte contenida, solo desglose); `monto_total_usd = base_gravada + recargo_mora_usd`. Todo **server-authority**.
- **Campos**: `pedidos.tasa_bcv` (referencia) y `cobros.moneda`/`tasa_aplicada`/`monto_usd` guardan la moneda original y la tasa vigente al momento de la operación (histórico por transacción).
- **Tasas**: histórico en `tasas_cambio` (fuente BCV); la tasa vigente es la fila con mayor `fecha`.
- **IVA**: tasa global configurable (`configuracion.iva_pct`) y **por pedido** (`pedidos.iva_pct`), editable/exonerable. El precio unitario **ya incluye** el IVA; `iva_usd` es la parte contenida (desglose).
- **Recargo por mora**: **16% único** al cumplir **15 días vencido** con saldo (job `pg_cron`), sobre el **total sin recargo** (no sobre el saldo) según `configuracion.recargo_mora_pct` + `configuracion.dias_mora` → `pedidos.recargo_mora_usd`. No se repite.
- **Contado → crédito**: al vencer la ventana de **3 días** (`configuracion.ventana_contado_dias`) un contado con saldo se convierte a crédito con `fecha_vencimiento = fecha_entrega + 15`, guardando `tipo_venta_original = 'contado'` y `convertido_a_credito_at` (ADR-30).
- **Precio unitario**: config global `precio_unitario_credito`/`precio_unitario_contado` según `tipo_venta`; editable por pedido.
- **BPP / índice de recaudación (ADR-31)**: cohorte por `fecha_entrega`; **índice = cobros con `fecha_cobro <= corte` ÷ facturado × 100**; corte default `inicio + 15`; no verificados suman y se reporta % verificado. **Ticket promedio = facturado ÷ pedidos** y **tasa de cobro a tiempo = cobrado al vencer ÷ factura base × 100** son métricas separadas. Modos `base` (sin recargo, default) y `total` (con recargo). Atribución por cartera (`cobrador_asignado_id`/`supervisor_id`) con `% Cumplimiento`; el promotor no es dimensión BPP. “Cobros registrados” usa `registrado_por` solo como KPI operativo/auditoría, no como cobranza BPP.
- **Descuento por USD**: **manual**; se aplica a nivel del pedido (`pedidos.descuento_usd`, USD) y reduce el total (el IVA ya está en el precio). Configurable por el dueño (clave `descuento_usd_pct`).
- **Alcance del descuento**: reduce el total del pedido; **no** se registra en cada `cobro`. `saldo = max(0, monto_total_usd − SUM(cobros.monto_usd))`.
- **Precisión**: USD con 2 decimales (`NUMERIC(14,2)`); tasas con 6 (`NUMERIC(18,6)`); IVA con 2 (`NUMERIC(5,2)`).

## Geografía

- Jerarquía `estados` → `municipios` → `zonas`. Solo se opera en **Carabobo** y **Aragua**.
- `zonas.municipio_id` FK → `municipios.id`; `clientes.zona_id` FK → `zonas.id`.
- RLS: `estados` y `municipios` son catálogos de **solo lectura** para `authenticated`; su escritura queda en `admin`/`owner`.

## Jobs programados (pg_cron)

| Job | Frecuencia | Acción |
|-----|-----------|--------|
| `marcar_vencidos` | diario | `pedidos.deuda_estado = 'vencido'` cuando `fecha_vencimiento < now()` y saldo > 0 |
| `convertir_contado_vencido` | diario | al vencer la ventana de 3 días, contados con saldo → `tipo_venta = 'credito'`, vencimiento entrega + 15, guarda `tipo_venta_original`/`convertido_a_credito_at` (ADR-30) |
| `aplicar_recargo_mora` | diario | al cumplir 15 días vencido, `recargo_mora_usd` = **total sin recargo × 16%** una sola vez; recalcula `monto_total_usd` (ADR-18) |
| `inactivar_clientes` | diario | `clientes.activo = false` tras 7 días sin pedidos (excepto con deuda pendiente) |
| `recomputar_kpis` | diario | consolida `kpis_diarios` de cierre (los triggers cubren el tiempo real); incluye snapshot de BPP por cohorte (ADR-31) |

## Mapeo de Historias de Usuario a Endpoints

| Historia (PRD) | Endpoint (TRD) | Operación en DB |
|----------------|----------------|-----------------|
| US-1.1 | `POST /v1/clientes` | INSERT clientes |
| US-1.2 | `PUT /v1/clientes/{id}` | UPDATE clientes |
| US-1.3 | `GET /v1/clientes`, `GET /v1/cobros/historial/{cliente_id}` | SELECT clientes, cobros |
| US-1.4 | `PUT /v1/clientes/{id}` | UPDATE clientes (`limite_credito`); `score_crediticio` se recalcula por comportamiento |
| US-2.1 | `POST /v1/pedidos` | INSERT pedidos (`estado=captado`) |
| US-2.2 | `PUT /v1/pedidos/{id}/evaluar` | UPDATE pedidos (`evaluado`/`rechazado`, `supervisor_id`) |
| US-2.3 | `PUT /v1/pedidos/{id}/entregar` | UPDATE pedidos (`entregado`), INSERT stock_vehiculo `entrega` |
| US-2.4 | `POST /v1/cobros` | INSERT cobros; servidor recalcula `monto_pagado_usd`/`deuda_estado` |
| US-2.5 | `GET /v1/cobros`, `POST /v1/cobros` | SELECT/INSERT cobros (cartera del cobrador) |
| US-3.1 | `POST /v1/cobros` | INSERT cobros (múltiples métodos) |
| US-3.2 | `GET /v1/cobros/resumen/{periodo}` | SELECT agregado de cobros |
| US-3.3 | `PUT /v1/pedidos/{id}` (`descuento_usd`) | UPDATE pedidos (descuento manual) |
| US-3.4 | `POST /v1/visitas` | INSERT visitas_programadas |
| US-4.1 | Local (IndexedDB) | Escritura local en store `pending` |
| US-4.2 | `POST /v1/sync` | Flush de registros `pending` |
| US-4.3 | `POST /v1/sync` | Conflictos por `version` (LWW + 409 con ganador) |
| US-5.1 | `GET /v1/kpis/actuales` | SELECT kpis_diarios (Realtime) |
| US-5.2 | `GET /v1/kpis/periodo` | SELECT kpis_diarios (supervisor) |
| US-5.3 | `GET /v1/kpis/periodo` | SELECT kpis_diarios (promotor, asistencia) |
| US-6.1 | `POST /v1/recompensas` | INSERT recompensas |
| US-6.2 | `GET /v1/recompensas/historial/{usuario_id}` | SELECT recompensas |
| — (zonas) | `GET/POST /v1/zonas` | zonas |
| — (stock) | `POST /v1/stock/movimientos`, `GET /v1/stock/{supervisor_id}` | stock_vehiculo |
| — (devoluciones) | `POST /v1/devoluciones` | INSERT devoluciones + ajuste stock/deuda |
| — (tasas) | `GET /v1/tasas/actual`, `POST /v1/tasas` | tasas_cambio |
| — (config) | `GET /v1/configuracion`, `PUT /v1/configuracion/{clave}` | configuracion |
| — (nóminas) | `POST /v1/nominas`, `PUT /v1/nominas/{id}/pagar` | nominas |
| — (usuarios) | `POST /v1/usuarios` | Creación de usuarios por admin (no self-signup) |

## Metadata de la Base de Datos

- **Motor**: PostgreSQL (v15+) vía Supabase
- **Almacenamiento de fotos**: Supabase Storage; los campos `foto_*` guardan la **ruta del archivo** (no URL pública); acceso vía URL firmada de corta vida
- **Autenticación**: Supabase Auth (JWT + Refresh Tokens); el backend Node valida el JWT de Supabase
- **Acceso del backend**: `service_role` + autorización en middleware Express (ADR-01)
- **Sincronización**: IndexedDB + Service Workers + Auto-sync
- **Concurrencia**: columna `version` (entero) en tablas sincronizables + `updated_at`; **LWW** con `409` de respuesta (registro ganador) si la `version` entrante es menor (ADR-02)
- **Borrados**: soft-delete mediante `deleted_at` (se propagan en la sincronización)
- **IDs**: UUID v4 generados en cliente al crear registros offline
- **Cifrado**: cifrado en reposo de Supabase + RLS estricto en Storage + URLs firmadas (ADR-16). No se usa cifrado cliente.
- **Integridad de dinero**: `cobros` append-only salvo edición/borrado `owner`/`admin` (auditoría + soft-delete `deleted_at`; ADR-24, ADR-27); `pedidos.monto_total_usd` (server-authority), `monto_pagado_usd` y `deuda_estado` recalculados en servidor

## Notas de Implementación

1. **Último cambio gana** (RNF-04): cada registro syncable lleva `version` y `updated_at`. Conflicto → gana mayor `version`; el perdedor recibe `409` con el registro ganador. `cobros` es append-only salvo edición/borrado lógico `owner`/`admin` (ADR-24, ADR-27).
2. **Offline-first**: las operaciones se registran en IndexedDB (store `pending`) y se envían por `POST /v1/sync` al reconectar.
3. **Multi-moneda**: USD referencial; el descuento por pago en USD es manual (`pedidos.descuento_usd`) y reduce el monto adeudado; no se guarda en `cobros`.
4. **Plazo de crédito**: 15 días por defecto (`pedidos.dias_credito`), configurable por supervisor/admin. `fecha_vencimiento = fecha_entrega + dias_credito`.
5. **Cambio a `vencido`**: job `pg_cron` revisa `fecha_vencimiento` y actualiza `deuda_estado`.
6. **Relación `estado` ↔ `deuda_estado`**: `estado` es el ciclo del pedido; `deuda_estado` la deuda derivada. Ambos se recalculan/validan en el servidor.
7. **`clientes.activo`**: `false` tras 7 días sin pedidos (pg_cron); los inactivos no aparecen en ruta salvo deuda pendiente.
8. **Quién cierra la deuda**: supervisor o cobrador; el admin puede corregir. Un único flujo de cierre en la API.
9. **KPIs en tiempo real**: triggers + Realtime (ADR-14).
10. **Asignación de cartera**: `pedidos.cobrador_asignado_id` sobre deudas `vencido` (ADR-25); la RLS del cobrador filtra `pedidos.cobrador_asignado_id = auth.uid()` y los clientes con `is_my_client()`. `clientes.cobrador_asignado_id` **se eliminó**.
11. **Auditoría de estados**: cada transición inserta una fila en `pedidos_historial`.
12. **Escalabilidad**: Supabase soporta la carga concurrente de múltiples dispositivos móviles.
13. **Recargo único (ADR-18)**: 16% a los 15 días vencido sobre el total sin recargo, no sobre el saldo; requiere `recargo_mora_usd = 0` para aplicar.
14. **Contado → crédito (ADR-30)**: al vencer la ventana de 3 días con saldo se cambia `tipo_venta` y se fija vencimiento entrega + 15, preservando `tipo_venta_original`.
15. **BPP (ADR-31)**: índice porcentual = cobros al corte ÷ facturado de pedidos entregados de la cohorte; ticket promedio y tasa de cobro a tiempo separados; modos base/total; no verificados suman; snapshot en `kpis_diarios.detalle`.
16. **Atribución (ADR-32)**: `registrado_por` es auditoría; la cobranza real usa `cobrador_id` → `supervisor_id` → `registrado_por`. Owner/admin eligen captador, supervisor de entrega y cobrador; los demás roles se atribuyen implícitamente.
