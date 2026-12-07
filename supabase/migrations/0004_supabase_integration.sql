-- ============================================================================
-- Briannoel ERP — 0004_supabase_integration.sql
-- Reconciliación de esquema, RLS endurecido, triggers de autoridad de servidor,
-- pg_cron nocturno, Storage privado (evidencias) y Realtime.
-- Totalmente idempotente.
-- ============================================================================

-- ============================================================================
-- 1. RECONCILIACIÓN DE ESQUEMA
-- ============================================================================

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS activo BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE public.profiles
  ALTER COLUMN phone SET DEFAULT '';

ALTER TABLE public.cobros
  ADD COLUMN IF NOT EXISTS version INTEGER NOT NULL DEFAULT 1;

-- updated_at faltante en tablas auxiliares
ALTER TABLE public.tasas_cambio
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

ALTER TABLE public.pagos_proveedores
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

ALTER TABLE public.pedidos_historial
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

ALTER TABLE public.categorias_flujo
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

-- version & deleted_at para sincronización delta offline
ALTER TABLE public.zonas
  ADD COLUMN IF NOT EXISTS version INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

ALTER TABLE public.estados
  ADD COLUMN IF NOT EXISTS version INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

ALTER TABLE public.municipios
  ADD COLUMN IF NOT EXISTS version INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

ALTER TABLE public.configuracion
  ADD COLUMN IF NOT EXISTS version INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

ALTER TABLE public.pedido_detalles
  ADD COLUMN IF NOT EXISTS version INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

ALTER TABLE public.cajas_cuentas
  ADD COLUMN IF NOT EXISTS version INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

ALTER TABLE public.categorias_flujo
  ADD COLUMN IF NOT EXISTS version INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

ALTER TABLE public.proveedores
  ADD COLUMN IF NOT EXISTS version INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

ALTER TABLE public.cuentas_por_pagar
  ADD COLUMN IF NOT EXISTS version INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

ALTER TABLE public.pagos_proveedores
  ADD COLUMN IF NOT EXISTS version INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

ALTER TABLE public.flujo_caja_movimientos
  ADD COLUMN IF NOT EXISTS version INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

ALTER TABLE public.nominas_periodos
  ADD COLUMN IF NOT EXISTS version INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

ALTER TABLE public.nominas_detalles
  ADD COLUMN IF NOT EXISTS version INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

ALTER TABLE public.nominas_adelantos
  ADD COLUMN IF NOT EXISTS version INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

-- Columnas de dominio alineadas con types/index.ts
ALTER TABLE public.devoluciones
  ADD COLUMN IF NOT EXISTS tipo_resolucion VARCHAR(20) NOT NULL DEFAULT 'mercancia',
  ADD COLUMN IF NOT EXISTS destino_dinero VARCHAR(30),
  ADD COLUMN IF NOT EXISTS caja_cuenta_id UUID REFERENCES public.cajas_cuentas(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS notas TEXT;

ALTER TABLE public.cajas_cuentas
  ADD COLUMN IF NOT EXISTS es_predeterminada BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE public.categorias_flujo
  ADD COLUMN IF NOT EXISTS icono VARCHAR(60);

ALTER TABLE public.cuentas_por_pagar
  ADD COLUMN IF NOT EXISTS tipo VARCHAR(20) NOT NULL DEFAULT 'egreso',
  ADD COLUMN IF NOT EXISTS contraparte_tipo VARCHAR(20),
  ADD COLUMN IF NOT EXISTS contraparte_id UUID,
  ADD COLUMN IF NOT EXISTS contraparte_nombre VARCHAR(200),
  ADD COLUMN IF NOT EXISTS numero_cuotas INTEGER,
  ADD COLUMN IF NOT EXISTS frecuencia_cuotas VARCHAR(20);

ALTER TABLE public.nominas_periodos
  ADD COLUMN IF NOT EXISTS monto_pagado_usd NUMERIC(14,2) NOT NULL DEFAULT 0.00,
  ADD COLUMN IF NOT EXISTS notas TEXT,
  ADD COLUMN IF NOT EXISTS colaborador_ids JSONB,
  ADD COLUMN IF NOT EXISTS pagos_parciales JSONB;

ALTER TABLE public.nominas_detalles
  ADD COLUMN IF NOT EXISTS adelantos_override_usd NUMERIC(14,2),
  ADD COLUMN IF NOT EXISTS desglose_incentivos JSONB;

ALTER TABLE public.nominas_adelantos
  ADD COLUMN IF NOT EXISTS cuota_por_nomina_usd NUMERIC(14,2),
  ADD COLUMN IF NOT EXISTS descuentos JSONB;

-- Índices en FKs y columnas de delta-sync
CREATE INDEX IF NOT EXISTS idx_profiles_role_activo ON public.profiles(role, activo);
CREATE INDEX IF NOT EXISTS idx_pedido_detalles_pedido ON public.pedido_detalles(pedido_id);
CREATE INDEX IF NOT EXISTS idx_cobros_updated ON public.cobros(updated_at);
CREATE INDEX IF NOT EXISTS idx_cajas_updated ON public.cajas_cuentas(updated_at);
CREATE INDEX IF NOT EXISTS idx_flujo_updated ON public.flujo_caja_movimientos(updated_at);
CREATE INDEX IF NOT EXISTS idx_nominas_periodos_updated ON public.nominas_periodos(updated_at);
CREATE INDEX IF NOT EXISTS idx_pagos_proveedores_cuenta ON public.pagos_proveedores(cuenta_por_pagar_id);

-- ============================================================================
-- 2. RLS ENDURECIDO Y FUNCIONES HELPER SEGURAS
-- ============================================================================

CREATE OR REPLACE FUNCTION public.app_current_role()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT role::text
  FROM public.profiles
  WHERE id = (select auth.uid())
    AND activo = true;
$$;

CREATE OR REPLACE FUNCTION public.is_my_client(p_cliente uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.pedidos p
    WHERE p.cliente_id = p_cliente
      AND p.cobrador_asignado_id = (select auth.uid())
      AND p.deuda_estado = 'vencido'
      AND p.deleted_at IS NULL
  );
$$;

-- Reemplazar políticas en pedido_detalles (sin USING (true))
DROP POLICY IF EXISTS "read_pedido_detalles" ON public.pedido_detalles;
DROP POLICY IF EXISTS "write_pedido_detalles" ON public.pedido_detalles;
DROP POLICY IF EXISTS "pedido_detalles_select" ON public.pedido_detalles;
DROP POLICY IF EXISTS "pedido_detalles_insert" ON public.pedido_detalles;
DROP POLICY IF EXISTS "pedido_detalles_update" ON public.pedido_detalles;
DROP POLICY IF EXISTS "pedido_detalles_delete" ON public.pedido_detalles;

CREATE POLICY "pedido_detalles_select" ON public.pedido_detalles
FOR SELECT TO authenticated
USING (
  (select public.app_current_role()) IN ('supervisor', 'admin', 'owner')
  OR EXISTS (
    SELECT 1
    FROM public.pedidos p
    WHERE p.id = pedido_detalles.pedido_id
      AND p.deleted_at IS NULL
      AND (
        ((select public.app_current_role()) = 'promotor' AND p.promotor_id = (select auth.uid()))
        OR (
          (select public.app_current_role()) = 'cobrador'
          AND p.cobrador_asignado_id = (select auth.uid())
          AND p.deuda_estado = 'vencido'
        )
      )
  )
);

CREATE POLICY "pedido_detalles_insert" ON public.pedido_detalles
FOR INSERT TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.pedidos p
    WHERE p.id = pedido_detalles.pedido_id
      AND p.deleted_at IS NULL
      AND (
        (select public.app_current_role()) IN ('supervisor', 'admin', 'owner')
        OR (
          (select public.app_current_role()) = 'promotor'
          AND p.promotor_id = (select auth.uid())
          AND p.estado = 'captado'
        )
      )
  )
);

CREATE POLICY "pedido_detalles_update" ON public.pedido_detalles
FOR UPDATE TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.pedidos p
    WHERE p.id = pedido_detalles.pedido_id
      AND p.deleted_at IS NULL
      AND (
        (select public.app_current_role()) IN ('supervisor', 'admin', 'owner')
        OR (
          (select public.app_current_role()) = 'promotor'
          AND p.promotor_id = (select auth.uid())
          AND p.estado = 'captado'
        )
      )
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.pedidos p
    WHERE p.id = pedido_detalles.pedido_id
      AND p.deleted_at IS NULL
      AND (
        (select public.app_current_role()) IN ('supervisor', 'admin', 'owner')
        OR (
          (select public.app_current_role()) = 'promotor'
          AND p.promotor_id = (select auth.uid())
          AND p.estado = 'captado'
        )
      )
  )
);

CREATE POLICY "pedido_detalles_delete" ON public.pedido_detalles
FOR DELETE TO authenticated
USING (
  (select public.app_current_role()) IN ('admin', 'owner')
  OR EXISTS (
    SELECT 1
    FROM public.pedidos p
    WHERE p.id = pedido_detalles.pedido_id
      AND (
        (select public.app_current_role()) = 'supervisor'
        OR (
          (select public.app_current_role()) = 'promotor'
          AND p.promotor_id = (select auth.uid())
          AND p.estado = 'captado'
        )
      )
  )
);

-- Endurecer políticas de escritura en pedidos (sin cobrador)
DROP POLICY IF EXISTS "pedidos_insert_by_role" ON public.pedidos;
DROP POLICY IF EXISTS "pedidos_update_by_role" ON public.pedidos;

CREATE POLICY "pedidos_insert_by_role" ON public.pedidos
FOR INSERT TO authenticated
WITH CHECK (
  (select public.app_current_role()) IN ('supervisor', 'admin', 'owner')
  OR ((select public.app_current_role()) = 'promotor' AND promotor_id = (select auth.uid()))
);

CREATE POLICY "pedidos_update_by_role" ON public.pedidos
FOR UPDATE TO authenticated
USING (
  (select public.app_current_role()) IN ('supervisor', 'admin', 'owner')
  OR ((select public.app_current_role()) = 'promotor' AND promotor_id = (select auth.uid()))
)
WITH CHECK (
  (select public.app_current_role()) IN ('supervisor', 'admin', 'owner')
  OR ((select public.app_current_role()) = 'promotor' AND promotor_id = (select auth.uid()))
);

-- Guard de columnas en pedidos para promotor
CREATE OR REPLACE FUNCTION public.fn_pedidos_role_guard()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF pg_trigger_depth() <= 1 AND (select public.app_current_role()) = 'promotor' THEN
    IF NEW.estado IS DISTINCT FROM OLD.estado
       OR NEW.descuento_usd IS DISTINCT FROM OLD.descuento_usd
       OR NEW.deuda_estado IS DISTINCT FROM OLD.deuda_estado
       OR NEW.precio_unitario_usd IS DISTINCT FROM OLD.precio_unitario_usd
       OR NEW.recargo_mora_usd IS DISTINCT FROM OLD.recargo_mora_usd
       OR NEW.supervisor_id IS DISTINCT FROM OLD.supervisor_id
       OR NEW.cobrador_asignado_id IS DISTINCT FROM OLD.cobrador_asignado_id
       OR NEW.saldo_condonado_usd IS DISTINCT FROM OLD.saldo_condonado_usd THEN
      RAISE EXCEPTION 'Permiso denegado: promotor no puede modificar campos financieros o de asignación del pedido'
        USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_01_pedidos_role_guard ON public.pedidos;
CREATE TRIGGER trg_01_pedidos_role_guard
  BEFORE UPDATE ON public.pedidos
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_pedidos_role_guard();

-- Guard de columnas en clientes para promotor
CREATE OR REPLACE FUNCTION public.fn_clientes_role_guard()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF pg_trigger_depth() <= 1 AND (select public.app_current_role()) = 'promotor' THEN
    IF NEW.limite_credito IS DISTINCT FROM OLD.limite_credito
       OR NEW.score_crediticio IS DISTINCT FROM OLD.score_crediticio
       OR NEW.saldo_a_favor_usd IS DISTINCT FROM OLD.saldo_a_favor_usd THEN
      RAISE EXCEPTION 'Permiso denegado: promotor no puede modificar limite_credito, score_crediticio ni saldo_a_favor_usd'
        USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_01_clientes_role_guard ON public.clientes;
CREATE TRIGGER trg_01_clientes_role_guard
  BEFORE UPDATE ON public.clientes
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_clientes_role_guard();

-- Endurecer cobros_insert_by_role
DROP POLICY IF EXISTS "cobros_insert_by_role" ON public.cobros;

CREATE POLICY "cobros_insert_by_role" ON public.cobros
FOR INSERT TO authenticated
WITH CHECK (
  (select public.app_current_role()) IN ('supervisor', 'admin', 'owner')
  OR (
    (select public.app_current_role()) = 'cobrador'
    AND registrado_por = (select auth.uid())
    AND verificado = false
    AND EXISTS (
      SELECT 1
      FROM public.pedidos p
      WHERE p.id = cobros.pedido_id
        AND p.cliente_id = cobros.cliente_id
        AND p.cobrador_asignado_id = (select auth.uid())
        AND p.deuda_estado = 'vencido'
        AND p.deleted_at IS NULL
    )
  )
);

-- Endurecer stock_vehiculo (cobrador solo SELECT)
DROP POLICY IF EXISTS "stock_by_role" ON public.stock_vehiculo;
DROP POLICY IF EXISTS "stock_read_by_role" ON public.stock_vehiculo;
DROP POLICY IF EXISTS "stock_insert_by_role" ON public.stock_vehiculo;
DROP POLICY IF EXISTS "stock_update_by_role" ON public.stock_vehiculo;
DROP POLICY IF EXISTS "stock_delete_by_role" ON public.stock_vehiculo;

CREATE POLICY "stock_read_by_role" ON public.stock_vehiculo
FOR SELECT TO authenticated
USING (
  (select public.app_current_role()) IN ('admin', 'owner', 'cobrador')
  OR ((select public.app_current_role()) = 'supervisor' AND supervisor_id = (select auth.uid()))
);

CREATE POLICY "stock_insert_by_role" ON public.stock_vehiculo
FOR INSERT TO authenticated
WITH CHECK (
  (select public.app_current_role()) IN ('admin', 'owner')
  OR ((select public.app_current_role()) = 'supervisor' AND supervisor_id = (select auth.uid()))
);

CREATE POLICY "stock_update_by_role" ON public.stock_vehiculo
FOR UPDATE TO authenticated
USING (
  (select public.app_current_role()) IN ('admin', 'owner')
  OR ((select public.app_current_role()) = 'supervisor' AND supervisor_id = (select auth.uid()))
)
WITH CHECK (
  (select public.app_current_role()) IN ('admin', 'owner')
  OR ((select public.app_current_role()) = 'supervisor' AND supervisor_id = (select auth.uid()))
);

CREATE POLICY "stock_delete_by_role" ON public.stock_vehiculo
FOR DELETE TO authenticated
USING (
  (select public.app_current_role()) IN ('admin', 'owner')
  OR ((select public.app_current_role()) = 'supervisor' AND supervisor_id = (select auth.uid()))
);

-- Revocar ejecución directa de jobs cron a usuarios del API y restringir helpers a authenticated
REVOKE EXECUTE ON FUNCTION
  public.job_marcar_pedidos_vencidos(),
  public.job_convertir_contado_vencido(),
  public.job_aplicar_recargo_mora(),
  public.job_inactivar_clientes()
FROM PUBLIC, anon, authenticated;

REVOKE EXECUTE ON FUNCTION
  public.app_current_role(),
  public.is_my_client(uuid)
FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION
  public.app_current_role(),
  public.is_my_client(uuid)
TO authenticated;

-- ============================================================================
-- 3. TRIGGERS DE AUTORIDAD DE SERVIDOR (DINERO, VERSIONES Y DEUDA)
-- ============================================================================

-- 3a. Función genérica de concurrencia optimista LWW
CREATE OR REPLACE FUNCTION public.fn_bump_version()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at := now();
  NEW.version := COALESCE(OLD.version, 1) + 1;
  RETURN NEW;
END;
$$;

-- 3b. Totales de servidor en pedidos
CREATE OR REPLACE FUNCTION public.fn_pedidos_server_totals()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_role text;
  v_is_privileged boolean;
  v_official_price numeric(14,2);
  v_config_iva numeric(5,2);
  v_detalles_qty integer;
  v_detalles_sub numeric(14,2);
  v_subtotal numeric(14,2);
  v_descuento numeric(14,2);
  v_taxable numeric(14,2);
  v_iva_pct numeric(5,2);
  v_iva numeric(14,2);
  v_mora numeric(14,2);
  v_dev_ajuste numeric(14,2);
BEGIN
  v_role := (select public.app_current_role());
  v_is_privileged := ((select auth.uid()) IS NULL OR v_role IN ('owner', 'admin'));

  -- Precio oficial desde productos o configuracion según tipo_venta
  SELECT CASE WHEN NEW.tipo_venta = 'contado' THEN p.precio_base_contado ELSE p.precio_base_credito END
  INTO v_official_price
  FROM public.productos p
  WHERE p.nombre = NEW.producto AND p.deleted_at IS NULL
  LIMIT 1;

  IF v_official_price IS NULL THEN
    SELECT NULLIF(c.valor #>> '{}', '')::numeric
    INTO v_official_price
    FROM public.configuracion c
    WHERE c.clave = CASE WHEN NEW.tipo_venta = 'contado' THEN 'precio_unitario_contado' ELSE 'precio_unitario_credito' END
      AND c.deleted_at IS NULL
    LIMIT 1;
  END IF;

  IF v_official_price IS NULL OR v_official_price <= 0 THEN
    v_official_price := CASE WHEN NEW.tipo_venta = 'contado' THEN 1.75 ELSE 2.00 END;
  END IF;

  SELECT NULLIF(c.valor #>> '{}', '')::numeric
  INTO v_config_iva
  FROM public.configuracion c
  WHERE c.clave = 'iva_pct' AND c.deleted_at IS NULL
  LIMIT 1;

  IF v_config_iva IS NULL THEN
    v_config_iva := 16.00;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NOT v_is_privileged OR NEW.precio_unitario_usd IS NULL OR NEW.precio_unitario_usd <= 0 THEN
      NEW.precio_unitario_usd := v_official_price;
    END IF;
    IF NOT v_is_privileged OR NEW.iva_pct IS NULL THEN
      NEW.iva_pct := v_config_iva;
    END IF;
    NEW.version := COALESCE(NEW.version, 1);
  ELSE
    IF NOT v_is_privileged THEN
      IF NEW.tipo_venta IS DISTINCT FROM OLD.tipo_venta THEN
        NEW.precio_unitario_usd := v_official_price;
      ELSE
        NEW.precio_unitario_usd := OLD.precio_unitario_usd;
      END IF;
    ELSIF NEW.precio_unitario_usd IS NULL OR NEW.precio_unitario_usd <= 0 THEN
      NEW.precio_unitario_usd := v_official_price;
    END IF;
    NEW.updated_at := now();
    NEW.version := COALESCE(OLD.version, 1) + 1;
  END IF;

  -- Si existen líneas en pedido_detalles, sumar desde allí
  SELECT COALESCE(SUM(d.cantidad), 0), COALESCE(SUM(d.subtotal_usd), 0)
  INTO v_detalles_qty, v_detalles_sub
  FROM public.pedido_detalles d
  WHERE d.pedido_id = NEW.id
    AND d.deleted_at IS NULL;

  IF v_detalles_qty > 0 THEN
    NEW.cantidad := v_detalles_qty;
    v_subtotal := ROUND(v_detalles_sub, 2);
  ELSE
    v_subtotal := ROUND(COALESCE(NEW.precio_unitario_usd, 0) * COALESCE(NEW.cantidad, 0), 2);
  END IF;

  -- Descontar devoluciones con ajuste de deuda si existen
  SELECT COALESCE(SUM(dev.monto_ajuste_usd), 0)
  INTO v_dev_ajuste
  FROM public.devoluciones dev
  WHERE dev.pedido_id = NEW.id
    AND dev.deleted_at IS NULL
    AND dev.ajusta_deuda = true
    AND (dev.destino_dinero IS NULL OR dev.destino_dinero = 'ajuste_deuda');

  v_descuento := GREATEST(0, COALESCE(NEW.descuento_usd, 0));
  v_taxable := ROUND(GREATEST(0, v_subtotal - v_descuento), 2);
  v_iva_pct := GREATEST(0, COALESCE(NEW.iva_pct, v_config_iva));
  v_iva := CASE WHEN v_iva_pct > 0 THEN ROUND((v_taxable * v_iva_pct) / (100 + v_iva_pct), 2) ELSE 0.00 END;
  v_mora := GREATEST(0, COALESCE(NEW.recargo_mora_usd, 0));

  NEW.subtotal_usd := v_subtotal;
  NEW.iva_usd := v_iva;
  NEW.monto_total_usd := ROUND(GREATEST(0, v_taxable + v_mora - v_dev_ajuste), 2);

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_02_pedidos_server_totals ON public.pedidos;
CREATE TRIGGER trg_02_pedidos_server_totals
  BEFORE INSERT OR UPDATE ON public.pedidos
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_pedidos_server_totals();

-- 3c. Recálculo de pedido al cambiar pedido_detalles
CREATE OR REPLACE FUNCTION public.fn_pedido_detalles_recalc_order()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_pedido_id uuid;
  v_cantidad integer;
  v_subtotal numeric(14,2);
BEGIN
  v_pedido_id := COALESCE(NEW.pedido_id, OLD.pedido_id);

  SELECT COALESCE(SUM(d.cantidad), 0), COALESCE(SUM(d.subtotal_usd), 0)
  INTO v_cantidad, v_subtotal
  FROM public.pedido_detalles d
  WHERE d.pedido_id = v_pedido_id
    AND d.deleted_at IS NULL;

  IF v_cantidad > 0 THEN
    UPDATE public.pedidos
    SET cantidad = v_cantidad,
        subtotal_usd = ROUND(v_subtotal, 2)
    WHERE id = v_pedido_id;
  END IF;

  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_pedido_detalles_recalc_order ON public.pedido_detalles;
CREATE TRIGGER trg_pedido_detalles_recalc_order
  AFTER INSERT OR UPDATE OR DELETE ON public.pedido_detalles
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_pedido_detalles_recalc_order();

-- 3d. Invalidación de verificación al editar cobro
CREATE OR REPLACE FUNCTION public.fn_cobros_audit_edit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NEW.editado_en IS DISTINCT FROM OLD.editado_en THEN
    NEW.verificado := false;
    NEW.verificado_por := NULL;
    NEW.verificado_at := NULL;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_01_cobros_audit_edit ON public.cobros;
CREATE TRIGGER trg_01_cobros_audit_edit
  BEFORE UPDATE ON public.cobros
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_cobros_audit_edit();

-- 3e. Recálculo de deuda en pedidos y billetera en clientes al cambiar cobros
CREATE OR REPLACE FUNCTION public.fn_cobros_recalc_pedido()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_pedido_id uuid;
  v_cliente_id uuid;
  v_total numeric(14,2);
  v_condonado numeric(14,2);
  v_vencimiento timestamptz;
  v_estado public.estado_pedido;
  v_old_estado public.estado_pedido;
  v_old_paid numeric(14,2);
  v_old_deuda public.deuda_estado;
  v_new_paid numeric(14,2);
  v_before_paid numeric(14,2);
  v_net_obligation numeric(14,2);
  v_overpay_before numeric(14,2);
  v_overpay_after numeric(14,2);
  v_spend_before numeric(14,2);
  v_spend_after numeric(14,2);
  v_wallet_delta numeric(14,2);
  v_saldo numeric(14,2);
  v_deuda_estado public.deuda_estado;
  v_new_estado public.estado_pedido;
BEGIN
  v_pedido_id := COALESCE(NEW.pedido_id, OLD.pedido_id);
  v_cliente_id := COALESCE(NEW.cliente_id, OLD.cliente_id);

  SELECT monto_total_usd, COALESCE(saldo_condonado_usd, 0), fecha_vencimiento, estado, monto_pagado_usd, deuda_estado
  INTO v_total, v_condonado, v_vencimiento, v_old_estado, v_old_paid, v_old_deuda
  FROM public.pedidos
  WHERE id = v_pedido_id;

  IF NOT FOUND THEN
    RETURN COALESCE(NEW, OLD);
  END IF;

  SELECT COALESCE(SUM(c.monto_usd), 0)
  INTO v_new_paid
  FROM public.cobros c
  WHERE c.pedido_id = v_pedido_id
    AND c.deleted_at IS NULL;

  v_new_paid := ROUND(v_new_paid, 2);

  IF TG_OP = 'INSERT' THEN
    v_before_paid := v_new_paid - (CASE WHEN NEW.deleted_at IS NULL THEN NEW.monto_usd ELSE 0 END);
  ELSIF TG_OP = 'UPDATE' THEN
    v_before_paid := v_new_paid
      - (CASE WHEN NEW.deleted_at IS NULL THEN NEW.monto_usd ELSE 0 END)
      + (CASE WHEN OLD.deleted_at IS NULL THEN OLD.monto_usd ELSE 0 END);
  ELSE
    v_before_paid := v_new_paid + (CASE WHEN OLD.deleted_at IS NULL THEN OLD.monto_usd ELSE 0 END);
  END IF;

  v_net_obligation := GREATEST(0, v_total - v_condonado);
  v_overpay_before := GREATEST(0, ROUND(v_before_paid - v_net_obligation, 2));
  v_overpay_after := GREATEST(0, ROUND(v_new_paid - v_net_obligation, 2));

  v_spend_before := CASE
    WHEN TG_OP IN ('UPDATE', 'DELETE') AND OLD.deleted_at IS NULL AND OLD.metodo_pago = 'saldo_a_favor'
    THEN OLD.monto_usd ELSE 0
  END;
  v_spend_after := CASE
    WHEN TG_OP IN ('INSERT', 'UPDATE') AND NEW.deleted_at IS NULL AND NEW.metodo_pago = 'saldo_a_favor'
    THEN NEW.monto_usd ELSE 0
  END;

  v_wallet_delta := ROUND((v_overpay_after - v_overpay_before) - (v_spend_after - v_spend_before), 2);

  IF v_wallet_delta <> 0 THEN
    UPDATE public.clientes
    SET saldo_a_favor_usd = ROUND(GREATEST(0, COALESCE(saldo_a_favor_usd, 0) + v_wallet_delta), 2)
    WHERE id = v_cliente_id;
  END IF;

  v_saldo := ROUND(GREATEST(0, v_total - v_new_paid - v_condonado), 2);
  v_deuda_estado := CASE
    WHEN v_saldo <= 0 THEN 'pagado'::public.deuda_estado
    WHEN v_vencimiento < now() THEN 'vencido'::public.deuda_estado
    WHEN v_new_paid > 0 THEN 'pagando'::public.deuda_estado
    ELSE 'pendiente'::public.deuda_estado
  END;

  v_new_estado := v_old_estado;
  IF v_old_estado IN ('entregado', 'cerrado') THEN
    v_new_estado := CASE WHEN v_saldo <= 0 THEN 'cerrado'::public.estado_pedido ELSE 'entregado'::public.estado_pedido END;
  END IF;

  IF v_old_paid IS DISTINCT FROM v_new_paid
     OR v_old_deuda IS DISTINCT FROM v_deuda_estado
     OR v_old_estado IS DISTINCT FROM v_new_estado THEN
    UPDATE public.pedidos
    SET monto_pagado_usd = v_new_paid,
        deuda_estado = v_deuda_estado,
        estado = v_new_estado
    WHERE id = v_pedido_id;
  END IF;

  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_cobros_recalc_pedido ON public.cobros;
CREATE TRIGGER trg_cobros_recalc_pedido
  AFTER INSERT OR UPDATE OR DELETE ON public.cobros
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_cobros_recalc_pedido();

-- 3f. Recálculo de pedido al registrar o actualizar devoluciones
CREATE OR REPLACE FUNCTION public.fn_devoluciones_recalc_pedido()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_pedido_id uuid;
  v_total numeric(14,2);
  v_paid numeric(14,2);
  v_condonado numeric(14,2);
  v_vencimiento timestamptz;
  v_estado public.estado_pedido;
  v_saldo numeric(14,2);
  v_deuda_estado public.deuda_estado;
BEGIN
  v_pedido_id := COALESCE(NEW.pedido_id, OLD.pedido_id);

  IF COALESCE(NEW.ajusta_deuda, false) = true OR COALESCE(OLD.ajusta_deuda, false) = true THEN
    -- Forzar recálculo de monto_total_usd en trg_02_pedidos_server_totals
    UPDATE public.pedidos
    SET updated_at = now()
    WHERE id = v_pedido_id;

    SELECT monto_total_usd, monto_pagado_usd, COALESCE(saldo_condonado_usd, 0), fecha_vencimiento, estado
    INTO v_total, v_paid, v_condonado, v_vencimiento, v_estado
    FROM public.pedidos
    WHERE id = v_pedido_id;

    IF FOUND THEN
      v_saldo := ROUND(GREATEST(0, v_total - v_paid - v_condonado), 2);
      v_deuda_estado := CASE
        WHEN v_saldo <= 0 THEN 'pagado'::public.deuda_estado
        WHEN v_vencimiento < now() THEN 'vencido'::public.deuda_estado
        WHEN v_paid > 0 THEN 'pagando'::public.deuda_estado
        ELSE 'pendiente'::public.deuda_estado
      END;

      UPDATE public.pedidos
      SET deuda_estado = v_deuda_estado
      WHERE id = v_pedido_id
        AND deuda_estado IS DISTINCT FROM v_deuda_estado;
    END IF;
  END IF;

  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_devoluciones_recalc_pedido ON public.devoluciones;
CREATE TRIGGER trg_devoluciones_recalc_pedido
  AFTER INSERT OR UPDATE ON public.devoluciones
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_devoluciones_recalc_pedido();

-- 3g. Aplicar fn_bump_version() a todas las tablas versionadas
DO $$
DECLARE
  v_tbl text;
  v_tables text[] := ARRAY[
    'clientes',
    'productos',
    'stock_vehiculo',
    'devoluciones',
    'visitas_programadas',
    'cobros',
    'zonas',
    'cajas_cuentas',
    'cuentas_por_pagar',
    'flujo_caja_movimientos',
    'nominas_periodos',
    'nominas_detalles',
    'nominas_adelantos'
  ];
BEGIN
  FOREACH v_tbl IN ARRAY v_tables LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_02_bump_version ON public.%I', v_tbl);
    EXECUTE format(
      'CREATE TRIGGER trg_02_bump_version BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.fn_bump_version()',
      v_tbl
    );
  END LOOP;
END $$;

-- ============================================================================
-- 4. JOBS PG_CRON ENDURECIDOS Y PROGRAMACIÓN NOCTURNA
-- ============================================================================

CREATE OR REPLACE FUNCTION public.job_marcar_pedidos_vencidos()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  UPDATE public.pedidos
  SET deuda_estado = 'vencido'
  WHERE deleted_at IS NULL
    AND estado = 'entregado'
    AND deuda_estado IN ('pendiente', 'pagando')
    AND fecha_vencimiento < now()
    AND (monto_total_usd - monto_pagado_usd - COALESCE(saldo_condonado_usd, 0)) > 0;
END;
$$;

CREATE OR REPLACE FUNCTION public.job_convertir_contado_vencido()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_precio_credito numeric(14,2);
  v_plazo_default integer;
  v_ventana_dias integer;
BEGIN
  SELECT NULLIF(c.valor #>> '{}', '')::numeric
  INTO v_precio_credito
  FROM public.configuracion c
  WHERE c.clave = 'precio_unitario_credito' AND c.deleted_at IS NULL
  LIMIT 1;
  v_precio_credito := COALESCE(v_precio_credito, 2.00);

  SELECT NULLIF(c.valor #>> '{}', '')::integer
  INTO v_plazo_default
  FROM public.configuracion c
  WHERE c.clave = 'plazo_credito_default' AND c.deleted_at IS NULL
  LIMIT 1;
  v_plazo_default := COALESCE(v_plazo_default, 15);

  SELECT NULLIF(c.valor #>> '{}', '')::integer
  INTO v_ventana_dias
  FROM public.configuracion c
  WHERE c.clave = 'ventana_contado_dias' AND c.deleted_at IS NULL
  LIMIT 1;
  v_ventana_dias := COALESCE(v_ventana_dias, 3);

  -- Actualizar líneas de detalle al precio crédito del producto si aplica
  UPDATE public.pedido_detalles d
  SET precio_unitario_usd = pr.precio_base_credito,
      subtotal_usd = ROUND(d.cantidad * pr.precio_base_credito, 2),
      updated_at = now(),
      version = COALESCE(d.version, 1) + 1
  FROM public.pedidos p
  JOIN public.productos pr ON pr.id = d.producto_id
  WHERE d.pedido_id = p.id
    AND d.deleted_at IS NULL
    AND p.deleted_at IS NULL
    AND p.estado = 'entregado'
    AND p.tipo_venta = 'contado'
    AND COALESCE(p.fecha_entrega, p.fecha_pedido) + make_interval(days => v_ventana_dias) < now()
    AND (p.monto_total_usd - p.monto_pagado_usd - COALESCE(p.saldo_condonado_usd, 0)) > 0;

  -- Convertir pedidos de contado vencidos a crédito recalculando a precio crédito
  UPDATE public.pedidos p
  SET tipo_venta_original = 'contado',
      tipo_venta = 'credito',
      convertido_a_credito_at = now(),
      dias_credito = v_plazo_default,
      fecha_vencimiento = COALESCE(p.fecha_entrega, p.fecha_pedido) + make_interval(days => v_plazo_default),
      precio_unitario_usd = COALESCE(
        (SELECT pr.precio_base_credito FROM public.productos pr WHERE pr.nombre = p.producto AND pr.deleted_at IS NULL LIMIT 1),
        v_precio_credito
      )
  WHERE p.deleted_at IS NULL
    AND p.estado = 'entregado'
    AND p.tipo_venta = 'contado'
    AND COALESCE(p.fecha_entrega, p.fecha_pedido) + make_interval(days => v_ventana_dias) < now()
    AND (p.monto_total_usd - p.monto_pagado_usd - COALESCE(p.saldo_condonado_usd, 0)) > 0;
END;
$$;

CREATE OR REPLACE FUNCTION public.job_aplicar_recargo_mora()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  UPDATE public.pedidos
  SET recargo_mora_usd = ROUND(GREATEST(0, subtotal_usd - descuento_usd) * 0.16, 2)
  WHERE deleted_at IS NULL
    AND estado = 'entregado'
    AND deuda_estado = 'vencido'
    AND recargo_mora_usd = 0
    AND fecha_vencimiento + INTERVAL '6 days' <= now()
    AND (monto_total_usd - monto_pagado_usd - COALESCE(saldo_condonado_usd, 0)) > 0;
END;
$$;

CREATE OR REPLACE FUNCTION public.job_inactivar_clientes()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  UPDATE public.clientes c
  SET activo = false
  WHERE c.deleted_at IS NULL
    AND c.activo = true
    AND c.created_at < now() - INTERVAL '15 days'
    AND NOT EXISTS (
      SELECT 1
      FROM public.pedidos p
      WHERE p.cliente_id = c.id
        AND p.deleted_at IS NULL
        AND p.estado != 'cancelado'
        AND (
          p.fecha_pedido >= now() - INTERVAL '15 days'
          OR (p.monto_total_usd - p.monto_pagado_usd - COALESCE(p.saldo_condonado_usd, 0)) > 0
        )
    );
END;
$$;

REVOKE EXECUTE ON FUNCTION
  public.job_marcar_pedidos_vencidos(),
  public.job_convertir_contado_vencido(),
  public.job_aplicar_recargo_mora(),
  public.job_inactivar_clientes()
FROM PUBLIC, anon, authenticated;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'briannoel-nightly-jobs') THEN
      PERFORM cron.unschedule('briannoel-nightly-jobs');
    END IF;
    PERFORM cron.schedule(
      'briannoel-nightly-jobs',
      '5 4 * * *',
      $cron$
        SELECT public.job_convertir_contado_vencido();
        SELECT public.job_marcar_pedidos_vencidos();
        SELECT public.job_aplicar_recargo_mora();
        SELECT public.job_inactivar_clientes();
      $cron$
    );
  END IF;
END $$;

-- ============================================================================
-- 5. STORAGE PRIVADO (evidencias) Y POLÍTICAS RLS POR RUTA
-- ============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'evidencias',
  'evidencias',
  false,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE
SET public = false,
    file_size_limit = 5242880,
    allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp'];

DROP POLICY IF EXISTS "evidencias_select" ON storage.objects;
DROP POLICY IF EXISTS "evidencias_insert" ON storage.objects;
DROP POLICY IF EXISTS "evidencias_update" ON storage.objects;
DROP POLICY IF EXISTS "evidencias_delete" ON storage.objects;

CREATE POLICY "evidencias_select" ON storage.objects
FOR SELECT TO authenticated
USING (
  bucket_id = 'evidencias'
  AND (select public.app_current_role()) IS NOT NULL
  AND (
    (select public.app_current_role()) IN ('owner', 'admin', 'supervisor')
    OR ((select public.app_current_role()) = 'promotor' AND (storage.foldername(name))[1] = 'clientes')
    OR ((select public.app_current_role()) = 'cobrador' AND (storage.foldername(name))[1] IN ('clientes', 'cobros'))
  )
);

CREATE POLICY "evidencias_insert" ON storage.objects
FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'evidencias'
  AND (select public.app_current_role()) IS NOT NULL
  AND (
    (select public.app_current_role()) IN ('owner', 'admin')
    OR ((select public.app_current_role()) = 'supervisor' AND (storage.foldername(name))[1] IN ('clientes', 'cobros', 'flujo_caja'))
    OR ((select public.app_current_role()) = 'promotor' AND (storage.foldername(name))[1] = 'clientes')
    OR ((select public.app_current_role()) = 'cobrador' AND (storage.foldername(name))[1] = 'cobros')
  )
);

CREATE POLICY "evidencias_update" ON storage.objects
FOR UPDATE TO authenticated
USING (
  bucket_id = 'evidencias'
  AND (select public.app_current_role()) IS NOT NULL
  AND (
    (select public.app_current_role()) IN ('owner', 'admin')
    OR ((select public.app_current_role()) = 'supervisor' AND (storage.foldername(name))[1] IN ('clientes', 'cobros', 'flujo_caja'))
    OR ((select public.app_current_role()) = 'promotor' AND (storage.foldername(name))[1] = 'clientes')
    OR ((select public.app_current_role()) = 'cobrador' AND (storage.foldername(name))[1] = 'cobros')
  )
)
WITH CHECK (
  bucket_id = 'evidencias'
  AND (select public.app_current_role()) IS NOT NULL
  AND (
    (select public.app_current_role()) IN ('owner', 'admin')
    OR ((select public.app_current_role()) = 'supervisor' AND (storage.foldername(name))[1] IN ('clientes', 'cobros', 'flujo_caja'))
    OR ((select public.app_current_role()) = 'promotor' AND (storage.foldername(name))[1] = 'clientes')
    OR ((select public.app_current_role()) = 'cobrador' AND (storage.foldername(name))[1] = 'cobros')
  )
);

CREATE POLICY "evidencias_delete" ON storage.objects
FOR DELETE TO authenticated
USING (
  bucket_id = 'evidencias'
  AND (select public.app_current_role()) IN ('admin', 'owner')
);

-- ============================================================================
-- 6. PUBLICACIÓN REALTIME
-- ============================================================================

DO $$
DECLARE
  v_table text;
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    FOREACH v_table IN ARRAY ARRAY['pedidos', 'cobros', 'clientes', 'stock_vehiculo', 'configuracion'] LOOP
      BEGIN
        EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', v_table);
      EXCEPTION WHEN duplicate_object THEN
        NULL;
      END;
    END LOOP;
  END IF;
END $$;
