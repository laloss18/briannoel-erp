-- ============================================================================
-- Migration 0017: Production Integrity, Append-Only Audit Trail, Soft-Delete
-- Enforcement, Cash Balance Authority, Query Timeouts & Atomic RPCs
-- ============================================================================

-- 1. QUERY & LOCK TIMEOUTS FOR RUNTIME ROLE
-- Prevents runaway queries or lock pileups from exhausting connection pools.
ALTER ROLE authenticated SET statement_timeout = '15s';
ALTER ROLE authenticated SET lock_timeout = '5s';

-- 2. MISSING FOREIGN KEYS, UNIQUE INDEXES & CHECK CONSTRAINTS
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'fk_pedidos_premio_solicitado'
  ) THEN
    ALTER TABLE public.pedidos
      ADD CONSTRAINT fk_pedidos_premio_solicitado
      FOREIGN KEY (premio_solicitado_id) REFERENCES public.premios(id)
      ON DELETE SET NULL NOT VALID;
    ALTER TABLE public.pedidos VALIDATE CONSTRAINT fk_pedidos_premio_solicitado;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'fk_nominas_detalles_flujo_caja'
  ) THEN
    ALTER TABLE public.nominas_detalles
      ADD CONSTRAINT fk_nominas_detalles_flujo_caja
      FOREIGN KEY (flujo_caja_movimiento_id) REFERENCES public.flujo_caja_movimientos(id)
      ON DELETE SET NULL NOT VALID;
    ALTER TABLE public.nominas_detalles VALIDATE CONSTRAINT fk_nominas_detalles_flujo_caja;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_clientes_non_negative_balances'
  ) THEN
    ALTER TABLE public.clientes
      ADD CONSTRAINT chk_clientes_non_negative_balances
      CHECK (limite_credito >= 0 AND saldo_a_favor_usd >= 0) NOT VALID;
    ALTER TABLE public.clientes VALIDATE CONSTRAINT chk_clientes_non_negative_balances;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_productos_non_negative_prices'
  ) THEN
    ALTER TABLE public.productos
      ADD CONSTRAINT chk_productos_non_negative_prices
      CHECK (precio_base_credito >= 0 AND precio_base_contado >= 0) NOT VALID;
    ALTER TABLE public.productos VALIDATE CONSTRAINT chk_productos_non_negative_prices;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_pedidos_non_negative_amounts'
  ) THEN
    ALTER TABLE public.pedidos
      ADD CONSTRAINT chk_pedidos_non_negative_amounts
      CHECK (
        subtotal_usd >= 0
        AND descuento_usd >= 0
        AND iva_usd >= 0
        AND monto_total_usd >= 0
        AND monto_pagado_usd >= 0
        AND saldo_condonado_usd >= 0
      ) NOT VALID;
    ALTER TABLE public.pedidos VALIDATE CONSTRAINT chk_pedidos_non_negative_amounts;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_cuentas_por_pagar_valid_dates_amounts'
  ) THEN
    ALTER TABLE public.cuentas_por_pagar
      ADD CONSTRAINT chk_cuentas_por_pagar_valid_dates_amounts
      CHECK (
        monto_original_usd >= 0
        AND monto_pagado_usd >= 0
        AND fecha_vencimiento >= fecha_emision
      ) NOT VALID;
    ALTER TABLE public.cuentas_por_pagar VALIDATE CONSTRAINT chk_cuentas_por_pagar_valid_dates_amounts;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_nominas_periodos_valid_dates'
  ) THEN
    ALTER TABLE public.nominas_periodos
      ADD CONSTRAINT chk_nominas_periodos_valid_dates
      CHECK (fecha_fin >= fecha_inicio) NOT VALID;
    ALTER TABLE public.nominas_periodos VALIDATE CONSTRAINT chk_nominas_periodos_valid_dates;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_pagos_proveedores_positive_amount'
  ) THEN
    ALTER TABLE public.pagos_proveedores
      ADD CONSTRAINT chk_pagos_proveedores_positive_amount
      CHECK (monto_usd > 0) NOT VALID;
    ALTER TABLE public.pagos_proveedores VALIDATE CONSTRAINT chk_pagos_proveedores_positive_amount;
  END IF;
END
$$;

CREATE UNIQUE INDEX IF NOT EXISTS idx_premios_sku_unique_active
  ON public.premios (sku)
  WHERE deleted_at IS NULL AND sku IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_municipios_estado_nombre_unique
  ON public.municipios (estado_id, lower(nombre));

CREATE UNIQUE INDEX IF NOT EXISTS idx_zonas_municipio_nombre_unique
  ON public.zonas (municipio_id, lower(nombre));

-- 3. MISSING FK INDEXES & DUPLICATE INDEX CLEANUP
DROP INDEX IF EXISTS public.idx_pedido_detalles_pedido_id;

CREATE INDEX IF NOT EXISTS idx_pedido_detalles_producto_id
  ON public.pedido_detalles (producto_id);
CREATE INDEX IF NOT EXISTS idx_flujo_caja_pedido_id
  ON public.flujo_caja_movimientos (pedido_id) WHERE pedido_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_flujo_caja_cobro_id
  ON public.flujo_caja_movimientos (cobro_id) WHERE cobro_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_flujo_caja_nomina_detalle_id
  ON public.flujo_caja_movimientos (nomina_detalle_id) WHERE nomina_detalle_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_flujo_caja_proveedor_id
  ON public.flujo_caja_movimientos (proveedor_id) WHERE proveedor_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_flujo_caja_cuenta_por_pagar_id
  ON public.flujo_caja_movimientos (cuenta_por_pagar_id) WHERE cuenta_por_pagar_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_pagos_proveedores_proveedor_id
  ON public.pagos_proveedores (proveedor_id);
CREATE INDEX IF NOT EXISTS idx_pagos_proveedores_caja_origen_id
  ON public.pagos_proveedores (caja_origen_id);
CREATE INDEX IF NOT EXISTS idx_nominas_adelantos_periodo_id
  ON public.nominas_adelantos (nomina_periodo_id) WHERE nomina_periodo_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_recompensas_beneficiario_id
  ON public.recompensas (beneficiario_id);
CREATE INDEX IF NOT EXISTS idx_kpis_diarios_fecha_user
  ON public.kpis_diarios (fecha, user_id);

-- 4. ENFORCE SOFT-DELETE ONLY ON CORE FINANCIAL & BUSINESS TABLES
-- Revokes hard DELETE RLS policies so business history can never be physically destroyed.
DO $$
DECLARE
  v_rec RECORD;
BEGIN
  FOR v_rec IN
    SELECT schemaname, tablename, policyname
    FROM pg_policies
    WHERE schemaname = 'public'
      AND cmd = 'DELETE'
      AND tablename IN (
        'clientes',
        'pedidos',
        'pedido_detalles',
        'cobros',
        'devoluciones',
        'cajas_cuentas',
        'flujo_caja_movimientos',
        'cuentas_por_pagar',
        'pagos_proveedores',
        'nominas_periodos',
        'nominas_detalles',
        'nominas_adelantos',
        'premios',
        'canjes_premios',
        'arqueos_almacen'
      )
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I.%I', v_rec.policyname, v_rec.schemaname, v_rec.tablename);
  END LOOP;
END
$$;

-- 5. SERVER-AUTHORITY CASH ACCOUNT BALANCE TRIGGER
CREATE OR REPLACE FUNCTION public.fn_recalc_single_caja_balance(p_caja_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_saldo_usd NUMERIC(14,2) := 0;
  v_saldo_ves NUMERIC(18,2) := 0;
BEGIN
  IF p_caja_id IS NULL THEN
    RETURN;
  END IF;

  SELECT
    COALESCE(SUM(
      CASE
        WHEN caja_id = p_caja_id AND tipo = 'ingreso' THEN monto_usd
        WHEN caja_id = p_caja_id AND tipo IN ('egreso', 'transferencia') THEN -monto_usd
        WHEN caja_destino_id = p_caja_id AND tipo = 'transferencia' THEN monto_usd
        ELSE 0
      END
    ), 0),
    COALESCE(SUM(
      CASE
        WHEN caja_id = p_caja_id AND tipo = 'ingreso' THEN COALESCE(monto_ves, 0)
        WHEN caja_id = p_caja_id AND tipo IN ('egreso', 'transferencia') THEN -COALESCE(monto_ves, 0)
        WHEN caja_destino_id = p_caja_id AND tipo = 'transferencia' THEN COALESCE(monto_ves, 0)
        ELSE 0
      END
    ), 0)
  INTO v_saldo_usd, v_saldo_ves
  FROM public.flujo_caja_movimientos
  WHERE deleted_at IS NULL
    AND estado <> 'anulado'
    AND (caja_id = p_caja_id OR caja_destino_id = p_caja_id);

  UPDATE public.cajas_cuentas
  SET
    saldo_actual_usd = v_saldo_usd,
    saldo_actual_ves = v_saldo_ves,
    updated_at = now()
  WHERE id = p_caja_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.fn_flujo_caja_recalc_cajas()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM public.fn_recalc_single_caja_balance(OLD.caja_id);
    PERFORM public.fn_recalc_single_caja_balance(OLD.caja_destino_id);
    RETURN OLD;
  END IF;

  PERFORM public.fn_recalc_single_caja_balance(NEW.caja_id);
  PERFORM public.fn_recalc_single_caja_balance(NEW.caja_destino_id);

  IF TG_OP = 'UPDATE' THEN
    IF OLD.caja_id IS DISTINCT FROM NEW.caja_id THEN
      PERFORM public.fn_recalc_single_caja_balance(OLD.caja_id);
    END IF;
    IF OLD.caja_destino_id IS DISTINCT FROM NEW.caja_destino_id THEN
      PERFORM public.fn_recalc_single_caja_balance(OLD.caja_destino_id);
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION
  public.fn_recalc_single_caja_balance(UUID),
  public.fn_flujo_caja_recalc_cajas()
FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_flujo_caja_recalc_cajas ON public.flujo_caja_movimientos;
CREATE TRIGGER trg_flujo_caja_recalc_cajas
AFTER INSERT OR UPDATE OR DELETE ON public.flujo_caja_movimientos
FOR EACH ROW EXECUTE FUNCTION public.fn_flujo_caja_recalc_cajas();

-- 6. APPEND-ONLY AUDIT TRAIL (audit_logs)
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  actor_id UUID,
  actor_role TEXT,
  table_name TEXT NOT NULL,
  record_id TEXT,
  action TEXT NOT NULL CHECK (action IN ('INSERT', 'UPDATE', 'DELETE', 'EXPORT', 'AUTH')),
  before_data JSONB,
  after_data JSONB,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_occurred_at
  ON public.audit_logs (occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_table_record
  ON public.audit_logs (table_name, record_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_actor
  ON public.audit_logs (actor_id, occurred_at DESC);

ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "audit_logs_select_admin" ON public.audit_logs;
CREATE POLICY "audit_logs_select_admin" ON public.audit_logs
FOR SELECT TO authenticated
USING ((select public.app_current_role()) IN ('owner', 'admin'));

CREATE OR REPLACE FUNCTION public.fn_audit_logs_immutable()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  RAISE EXCEPTION 'public.audit_logs is append-only; UPDATE and DELETE are forbidden.';
END;
$$;

REVOKE EXECUTE ON FUNCTION public.fn_audit_logs_immutable() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_audit_logs_immutable ON public.audit_logs;
CREATE TRIGGER trg_audit_logs_immutable
BEFORE UPDATE OR DELETE ON public.audit_logs
FOR EACH ROW EXECUTE FUNCTION public.fn_audit_logs_immutable();

CREATE OR REPLACE FUNCTION public.fn_audit_row_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor_id UUID := auth.uid();
  v_actor_role TEXT;
  v_record_id TEXT;
BEGIN
  SELECT role::TEXT INTO v_actor_role
  FROM public.profiles
  WHERE id = v_actor_id;

  IF TG_OP = 'DELETE' THEN
    v_record_id := OLD.id::TEXT;
    INSERT INTO public.audit_logs (actor_id, actor_role, table_name, record_id, action, before_data, after_data)
    VALUES (v_actor_id, v_actor_role, TG_TABLE_NAME, v_record_id, 'DELETE', to_jsonb(OLD), NULL);
    RETURN OLD;
  ELSIF TG_OP = 'INSERT' THEN
    v_record_id := NEW.id::TEXT;
    INSERT INTO public.audit_logs (actor_id, actor_role, table_name, record_id, action, before_data, after_data)
    VALUES (v_actor_id, v_actor_role, TG_TABLE_NAME, v_record_id, 'INSERT', NULL, to_jsonb(NEW));
    RETURN NEW;
  ELSE
    v_record_id := NEW.id::TEXT;
    INSERT INTO public.audit_logs (actor_id, actor_role, table_name, record_id, action, before_data, after_data)
    VALUES (v_actor_id, v_actor_role, TG_TABLE_NAME, v_record_id, 'UPDATE', to_jsonb(OLD), to_jsonb(NEW));
    RETURN NEW;
  END IF;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.fn_audit_row_change() FROM PUBLIC, anon, authenticated;

DO $$
DECLARE
  v_tbl TEXT;
BEGIN
  FOREACH v_tbl IN ARRAY ARRAY[
    'pedidos',
    'cobros',
    'devoluciones',
    'flujo_caja_movimientos',
    'nominas_periodos',
    'profiles'
  ]
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_audit_%I ON public.%I', v_tbl, v_tbl);
    EXECUTE format(
      'CREATE TRIGGER trg_audit_%I AFTER INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.fn_audit_row_change()',
      v_tbl,
      v_tbl
    );
  END LOOP;
END
$$;

-- RPC callable by authenticated users to audit report/CSV/PDF exports
CREATE OR REPLACE FUNCTION public.rpc_log_export_audit(
  p_export_type TEXT,
  p_format TEXT,
  p_record_count INTEGER DEFAULT 0,
  p_filters JSONB DEFAULT '{}'::jsonb
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor_id UUID := auth.uid();
  v_actor_role TEXT;
  v_id UUID;
BEGIN
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT role::TEXT INTO v_actor_role
  FROM public.profiles
  WHERE id = v_actor_id AND activo = true AND estado_registro = 'aprobado';

  IF v_actor_role IS NULL THEN
    RAISE EXCEPTION 'Active approved profile required';
  END IF;

  INSERT INTO public.audit_logs (actor_id, actor_role, table_name, record_id, action, metadata)
  VALUES (
    v_actor_id,
    v_actor_role,
    COALESCE(NULLIF(trim(p_export_type), ''), 'export'),
    NULL,
    'EXPORT',
    jsonb_build_object(
      'format', COALESCE(p_format, 'unknown'),
      'record_count', GREATEST(COALESCE(p_record_count, 0), 0),
      'filters', COALESCE(p_filters, '{}'::jsonb)
    )
  )
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.rpc_log_export_audit(TEXT, TEXT, INTEGER, JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.rpc_log_export_audit(TEXT, TEXT, INTEGER, JSONB) TO authenticated;

-- 7. ATOMIC TRANSACTIONAL RPCs (SECURITY INVOKER — full RLS enforcement)

-- 7.1 Atomic Order + Items creation (idempotent on client UUID)
CREATE OR REPLACE FUNCTION public.rpc_create_order(
  p_order JSONB,
  p_items JSONB
)
RETURNS public.pedidos
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_order public.pedidos;
  v_item JSONB;
BEGIN
  INSERT INTO public.pedidos (
    id, cliente_id, promotor_id, supervisor_id, registrado_por,
    tipo_pago, estado, fecha_pedido, fecha_vencimiento,
    descuento_usd, tasa_bcv, notas, con_premio, premio_solicitado_id
  )
  VALUES (
    (p_order->>'id')::UUID,
    (p_order->>'cliente_id')::UUID,
    (p_order->>'promotor_id')::UUID,
    NULLIF(p_order->>'supervisor_id', '')::UUID,
    COALESCE(NULLIF(p_order->>'registrado_por', '')::UUID, auth.uid()),
    (p_order->>'tipo_pago')::public.tipo_pago_enum,
    COALESCE(NULLIF(p_order->>'estado', ''), 'captado')::public.pedido_estado_enum,
    COALESCE((p_order->>'fecha_pedido')::TIMESTAMPTZ, now()),
    NULLIF(p_order->>'fecha_vencimiento', '')::TIMESTAMPTZ,
    COALESCE((p_order->>'descuento_usd')::NUMERIC(14,2), 0),
    COALESCE((p_order->>'tasa_bcv')::NUMERIC(18,6), 1),
    NULLIF(p_order->>'notas', ''),
    COALESCE((p_order->>'con_premio')::BOOLEAN, false),
    NULLIF(p_order->>'premio_solicitado_id', '')::UUID
  )
  ON CONFLICT (id) DO UPDATE SET updated_at = now()
  RETURNING * INTO v_order;

  IF p_items IS NOT NULL AND jsonb_typeof(p_items) = 'array' THEN
    FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
    LOOP
      INSERT INTO public.pedido_detalles (
        id, pedido_id, producto_id, cantidad, precio_unitario_usd, subtotal_usd
      )
      VALUES (
        (v_item->>'id')::UUID,
        v_order.id,
        (v_item->>'producto_id')::UUID,
        (v_item->>'cantidad')::INTEGER,
        (v_item->>'precio_unitario_usd')::NUMERIC(14,4),
        (v_item->>'subtotal_usd')::NUMERIC(14,2)
      )
      ON CONFLICT (id) DO NOTHING;
    END LOOP;
  END IF;

  -- Reactivate customer atomically inside the same transaction
  UPDATE public.clientes
  SET activo = true, updated_at = now()
  WHERE id = v_order.cliente_id AND activo = false;

  SELECT * INTO v_order FROM public.pedidos WHERE id = v_order.id;
  RETURN v_order;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.rpc_create_order(JSONB, JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.rpc_create_order(JSONB, JSONB) TO authenticated;

-- 7.2 Atomic Supplier Payment + Cashflow Movement + Payable Update
CREATE OR REPLACE FUNCTION public.rpc_register_supplier_payment(
  p_movement JSONB,
  p_payment JSONB,
  p_payable_id UUID,
  p_payable_monto_pagado NUMERIC(14,2),
  p_payable_estado TEXT
)
RETURNS public.pagos_proveedores
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_payment public.pagos_proveedores;
BEGIN
  INSERT INTO public.flujo_caja_movimientos (
    id, tipo, categoria, caja_id, monto_usd, monto_ves, tasa_aplicada,
    moneda_original, descripcion, referencia, fecha, estado,
    proveedor_id, cuenta_por_pagar_id, registrado_por
  )
  VALUES (
    (p_movement->>'id')::UUID,
    'egreso',
    COALESCE(NULLIF(p_movement->>'categoria', ''), 'pago_proveedor'),
    (p_movement->>'caja_id')::UUID,
    (p_movement->>'monto_usd')::NUMERIC(14,2),
    NULLIF(p_movement->>'monto_ves', '')::NUMERIC(18,2),
    NULLIF(p_movement->>'tasa_aplicada', '')::NUMERIC(18,6),
    COALESCE(NULLIF(p_movement->>'moneda_original', ''), 'USD'),
    COALESCE(p_movement->>'descripcion', 'Pago a proveedor'),
    NULLIF(p_movement->>'referencia', ''),
    COALESCE((p_movement->>'fecha')::TIMESTAMPTZ, now()),
    COALESCE(NULLIF(p_movement->>'estado', ''), 'aprobado'),
    NULLIF(p_movement->>'proveedor_id', '')::UUID,
    p_payable_id,
    COALESCE(NULLIF(p_movement->>'registrado_por', '')::UUID, auth.uid())
  )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.pagos_proveedores (
    id, cuenta_por_pagar_id, proveedor_id, caja_origen_id,
    flujo_caja_movimiento_id, monto_usd, monto_ves, tasa_pago,
    metodo_pago, referencia, fecha_pago, notas, registrado_por
  )
  VALUES (
    (p_payment->>'id')::UUID,
    p_payable_id,
    NULLIF(p_payment->>'proveedor_id', '')::UUID,
    (p_payment->>'caja_origen_id')::UUID,
    (p_movement->>'id')::UUID,
    (p_payment->>'monto_usd')::NUMERIC(14,2),
    NULLIF(p_payment->>'monto_ves', '')::NUMERIC(18,2),
    NULLIF(p_payment->>'tasa_pago', '')::NUMERIC(18,6),
    COALESCE(NULLIF(p_payment->>'metodo_pago', ''), 'transferencia'),
    NULLIF(p_payment->>'referencia', ''),
    COALESCE((p_payment->>'fecha_pago')::TIMESTAMPTZ, now()),
    NULLIF(p_payment->>'notas', ''),
    COALESCE(NULLIF(p_payment->>'registrado_por', '')::UUID, auth.uid())
  )
  ON CONFLICT (id) DO UPDATE SET updated_at = now()
  RETURNING * INTO v_payment;

  UPDATE public.cuentas_por_pagar
  SET
    monto_pagado_usd = p_payable_monto_pagado,
    estado = p_payable_estado,
    updated_at = now()
  WHERE id = p_payable_id;

  RETURN v_payment;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.rpc_register_supplier_payment(JSONB, JSONB, UUID, NUMERIC, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.rpc_register_supplier_payment(JSONB, JSONB, UUID, NUMERIC, TEXT) TO authenticated;
