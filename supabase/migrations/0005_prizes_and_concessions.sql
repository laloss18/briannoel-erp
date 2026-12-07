-- ============================================================================
-- Briannoel ERP — 0005_prizes_and_concessions.sql
-- ADR-44: Canje de ganancia por premio en stock, doble tarifa crédito ($1.4285
-- normal vs $2.00 precio full), concesiones discrecionales e inventario de premios.
-- Totalmente idempotente.
-- ============================================================================

-- ============================================================================
-- 1. PRECISIÓN DE 4 DECIMALES PARA PRECIOS UNITARIOS ($1.4285 * 42 = $60.00)
-- ============================================================================

ALTER TABLE public.productos
  ALTER COLUMN precio_base_contado TYPE NUMERIC(14,4),
  ALTER COLUMN precio_base_credito TYPE NUMERIC(14,4),
  ADD COLUMN IF NOT EXISTS precio_base_credito_premio NUMERIC(14,4) NOT NULL DEFAULT 2.0000;

ALTER TABLE public.pedidos
  ALTER COLUMN precio_unitario_usd TYPE NUMERIC(14,4);

ALTER TABLE public.pedido_detalles
  ALTER COLUMN precio_unitario_usd TYPE NUMERIC(14,4);

-- ============================================================================
-- 2. COLUMNAS EN CLIENTES Y PEDIDOS
-- ============================================================================

ALTER TABLE public.clientes
  ADD COLUMN IF NOT EXISTS concesion_premio_habitual BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE public.pedidos
  ADD COLUMN IF NOT EXISTS con_premio BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS premio_concesion BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS premio_concesion_por UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS premio_concesion_en TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS premio_concesion_motivo TEXT;

-- ============================================================================
-- 3. NUEVAS TABLAS DE INVENTARIO Y CANJES DE PREMIOS (26 -> 29 TABLAS)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.premios (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre VARCHAR(200) NOT NULL,
  sku VARCHAR(80) NOT NULL,
  categoria VARCHAR(100) NOT NULL DEFAULT 'General',
  descripcion TEXT,
  costo_referencial_usd NUMERIC(14,2) NOT NULL DEFAULT 0.00 CHECK (costo_referencial_usd >= 0),
  stock_actual INTEGER NOT NULL DEFAULT 0 CHECK (stock_actual >= 0),
  activo BOOLEAN NOT NULL DEFAULT true,
  version INTEGER NOT NULL DEFAULT 1,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.canjes_premios (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pedido_id UUID NOT NULL REFERENCES public.pedidos(id) ON DELETE RESTRICT,
  cliente_id UUID NOT NULL REFERENCES public.clientes(id) ON DELETE RESTRICT,
  premio_id UUID NOT NULL REFERENCES public.premios(id) ON DELETE RESTRICT,
  premio_nombre VARCHAR(200) NOT NULL,
  cantidad INTEGER NOT NULL DEFAULT 1 CHECK (cantidad > 0),
  es_concesion BOOLEAN NOT NULL DEFAULT false,
  motivo_concesion TEXT,
  registrado_por UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  fecha_canje TIMESTAMPTZ NOT NULL DEFAULT now(),
  anulado_at TIMESTAMPTZ,
  anulado_por UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  motivo_anulacion TEXT,
  version INTEGER NOT NULL DEFAULT 1,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.premios_stock_movimientos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  premio_id UUID NOT NULL REFERENCES public.premios(id) ON DELETE RESTRICT,
  tipo_movimiento VARCHAR(20) NOT NULL CHECK (tipo_movimiento IN ('entrada', 'canje', 'reversion', 'ajuste')),
  cantidad INTEGER NOT NULL CHECK (cantidad <> 0),
  pedido_id UUID REFERENCES public.pedidos(id) ON DELETE SET NULL,
  canje_id UUID REFERENCES public.canjes_premios(id) ON DELETE SET NULL,
  registrado_por UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  notas TEXT,
  version INTEGER NOT NULL DEFAULT 1,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Índices de consulta y delta-sync
CREATE INDEX IF NOT EXISTS idx_premios_activo ON public.premios (activo) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_premios_updated ON public.premios (updated_at);
CREATE INDEX IF NOT EXISTS idx_canjes_premios_pedido ON public.canjes_premios (pedido_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_canjes_premios_cliente ON public.canjes_premios (cliente_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_canjes_premios_updated ON public.canjes_premios (updated_at);
CREATE INDEX IF NOT EXISTS idx_premios_mov_premio ON public.premios_stock_movimientos (premio_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_premios_mov_updated ON public.premios_stock_movimientos (updated_at);

-- ============================================================================
-- 4. TRIGGERS DE UPDATED_AT, SEGURIDAD DE COLUMNAS Y STOCK ATÓMICO
-- ============================================================================

CREATE OR REPLACE FUNCTION public.trg_set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS set_premios_updated_at ON public.premios;
CREATE TRIGGER set_premios_updated_at
  BEFORE UPDATE ON public.premios
  FOR EACH ROW EXECUTE FUNCTION public.trg_set_updated_at();

DROP TRIGGER IF EXISTS set_canjes_premios_updated_at ON public.canjes_premios;
CREATE TRIGGER set_canjes_premios_updated_at
  BEFORE UPDATE ON public.canjes_premios
  FOR EACH ROW EXECUTE FUNCTION public.trg_set_updated_at();

DROP TRIGGER IF EXISTS set_premios_stock_mov_updated_at ON public.premios_stock_movimientos;
CREATE TRIGGER set_premios_stock_mov_updated_at
  BEFORE UPDATE ON public.premios_stock_movimientos
  FOR EACH ROW EXECUTE FUNCTION public.trg_set_updated_at();

-- Proteger columnas privilegiadas de concesiones y con_premio post-creación
CREATE OR REPLACE FUNCTION public.trg_guard_pedido_prize_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_role TEXT;
BEGIN
  v_role := public.app_current_role();
  IF v_role IS NOT NULL AND v_role NOT IN ('admin', 'owner') THEN
    IF NEW.con_premio IS DISTINCT FROM OLD.con_premio
      OR NEW.premio_concesion IS DISTINCT FROM OLD.premio_concesion
      OR NEW.premio_concesion_por IS DISTINCT FROM OLD.premio_concesion_por
      OR NEW.premio_concesion_en IS DISTINCT FROM OLD.premio_concesion_en
      OR NEW.premio_concesion_motivo IS DISTINCT FROM OLD.premio_concesion_motivo
    THEN
      RAISE EXCEPTION 'Solo admin/owner puede modificar la modalidad de premio o concesiones del pedido'
        USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS guard_pedido_prize_columns ON public.pedidos;
CREATE TRIGGER guard_pedido_prize_columns
  BEFORE UPDATE ON public.pedidos
  FOR EACH ROW EXECUTE FUNCTION public.trg_guard_pedido_prize_columns();

CREATE OR REPLACE FUNCTION public.trg_guard_cliente_concesion_column()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_role TEXT;
BEGIN
  v_role := public.app_current_role();
  IF v_role IS NOT NULL AND v_role NOT IN ('admin', 'owner') THEN
    IF NEW.concesion_premio_habitual IS DISTINCT FROM OLD.concesion_premio_habitual THEN
      RAISE EXCEPTION 'Solo admin/owner puede modificar la concesión habitual de premios del cliente'
        USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS guard_cliente_concesion_column ON public.clientes;
CREATE TRIGGER guard_cliente_concesion_column
  BEFORE UPDATE ON public.clientes
  FOR EACH ROW EXECUTE FUNCTION public.trg_guard_cliente_concesion_column();

-- Autoridad de servidor: descuento y reversión atómica de stock de premios en canjes
CREATE OR REPLACE FUNCTION public.trg_sync_prize_stock_on_redemption()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_prize RECORD;
  v_order RECORD;
  v_min_units INTEGER := 42;
  v_active_redeemed INTEGER := 0;
  v_max_prizes INTEGER := 0;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.anulado_at IS NOT NULL OR NEW.deleted_at IS NOT NULL THEN
      RETURN NEW;
    END IF;

    SELECT * INTO v_order FROM public.pedidos WHERE id = NEW.pedido_id FOR UPDATE;
    IF NOT FOUND OR v_order.estado = 'cancelado' OR NOT v_order.con_premio THEN
      RAISE EXCEPTION 'El pedido no es elegible para canje de premio' USING ERRCODE = '23514';
    END IF;

    SELECT COALESCE((valor)::INTEGER, 42) INTO v_min_units
    FROM public.configuracion WHERE clave = 'unidades_minimas_premio' LIMIT 1;

    IF v_order.premio_concesion THEN
      v_max_prizes := GREATEST(1, FLOOR(v_order.cantidad / GREATEST(1, v_min_units)));
    ELSE
      v_max_prizes := FLOOR(v_order.cantidad / GREATEST(1, v_min_units));
    END IF;

    SELECT COALESCE(SUM(cantidad), 0) INTO v_active_redeemed
    FROM public.canjes_premios
    WHERE pedido_id = NEW.pedido_id AND anulado_at IS NULL AND deleted_at IS NULL;

    IF v_active_redeemed > v_max_prizes THEN
      RAISE EXCEPTION 'Cupo de premios excedido para el pedido' USING ERRCODE = '23514';
    END IF;

    SELECT * INTO v_prize FROM public.premios WHERE id = NEW.premio_id FOR UPDATE;
    IF NOT FOUND OR v_prize.stock_actual < NEW.cantidad THEN
      RAISE EXCEPTION 'Stock insuficiente para el premio seleccionado' USING ERRCODE = '23514';
    END IF;

    UPDATE public.premios
    SET stock_actual = stock_actual - NEW.cantidad,
        version = version + 1,
        updated_at = now()
    WHERE id = NEW.premio_id;

    INSERT INTO public.premios_stock_movimientos (
      premio_id, tipo_movimiento, cantidad, pedido_id, canje_id, registrado_por, notas
    ) VALUES (
      NEW.premio_id, 'canje', -NEW.cantidad, NEW.pedido_id, NEW.id, NEW.registrado_por,
      'Canje de premio registrado en pedido'
    );

    RETURN NEW;
  ELSIF TG_OP = 'UPDATE' THEN
    -- Anulación de un canje previamente activo -> restaurar stock
    IF OLD.anulado_at IS NULL AND NEW.anulado_at IS NOT NULL THEN
      UPDATE public.premios
      SET stock_actual = stock_actual + OLD.cantidad,
          version = version + 1,
          updated_at = now()
      WHERE id = OLD.premio_id;

      INSERT INTO public.premios_stock_movimientos (
        premio_id, tipo_movimiento, cantidad, pedido_id, canje_id, registrado_por, notas
      ) VALUES (
        OLD.premio_id, 'reversion', OLD.cantidad, OLD.pedido_id, OLD.id,
        COALESCE(NEW.anulado_por, OLD.registrado_por),
        COALESCE(NEW.motivo_anulacion, 'Anulación de canje de premio')
      );
    END IF;
    RETURN NEW;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS sync_prize_stock_on_redemption ON public.canjes_premios;
CREATE TRIGGER sync_prize_stock_on_redemption
  AFTER INSERT OR UPDATE OF anulado_at ON public.canjes_premios
  FOR EACH ROW EXECUTE FUNCTION public.trg_sync_prize_stock_on_redemption();

-- ============================================================================
-- 5. ROW LEVEL SECURITY (RLS)
-- ============================================================================

ALTER TABLE public.premios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.premios_stock_movimientos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.canjes_premios ENABLE ROW LEVEL SECURITY;

-- premios: lectura solo supervisor/admin/owner (promotor no ve costos); escritura solo admin/owner
DROP POLICY IF EXISTS premios_read_policy ON public.premios;
CREATE POLICY premios_read_policy ON public.premios
  FOR SELECT USING (public.app_current_role() IN ('supervisor', 'admin', 'owner'));

DROP POLICY IF EXISTS premios_write_policy ON public.premios;
CREATE POLICY premios_write_policy ON public.premios
  FOR ALL USING (public.app_current_role() IN ('admin', 'owner'))
  WITH CHECK (public.app_current_role() IN ('admin', 'owner'));

-- premios_stock_movimientos: lectura supervisor/admin/owner; escritura directa solo admin/owner
-- (los canjes de supervisor pasan por el trigger SECURITY DEFINER)
DROP POLICY IF EXISTS premios_mov_read_policy ON public.premios_stock_movimientos;
CREATE POLICY premios_mov_read_policy ON public.premios_stock_movimientos
  FOR SELECT USING (public.app_current_role() IN ('supervisor', 'admin', 'owner'));

DROP POLICY IF EXISTS premios_mov_write_policy ON public.premios_stock_movimientos;
CREATE POLICY premios_mov_write_policy ON public.premios_stock_movimientos
  FOR ALL USING (public.app_current_role() IN ('admin', 'owner'))
  WITH CHECK (public.app_current_role() IN ('admin', 'owner'));

-- canjes_premios: lectura replicando visibilidad del pedido; insert supervisor/admin/owner; update/delete admin/owner
DROP POLICY IF EXISTS canjes_premios_read_policy ON public.canjes_premios;
CREATE POLICY canjes_premios_read_policy ON public.canjes_premios
  FOR SELECT USING (
    public.app_current_role() IN ('supervisor', 'admin', 'owner')
    OR (
      public.app_current_role() = 'promotor'
      AND EXISTS (
        SELECT 1 FROM public.pedidos p
        WHERE p.id = canjes_premios.pedido_id AND p.promotor_id = auth.uid()
      )
    )
    OR (
      public.app_current_role() = 'cobrador'
      AND EXISTS (
        SELECT 1 FROM public.pedidos p
        WHERE p.id = canjes_premios.pedido_id AND p.cobrador_asignado_id = auth.uid()
      )
    )
  );

DROP POLICY IF EXISTS canjes_premios_insert_policy ON public.canjes_premios;
CREATE POLICY canjes_premios_insert_policy ON public.canjes_premios
  FOR INSERT WITH CHECK (public.app_current_role() IN ('supervisor', 'admin', 'owner'));

DROP POLICY IF EXISTS canjes_premios_update_policy ON public.canjes_premios;
CREATE POLICY canjes_premios_update_policy ON public.canjes_premios
  FOR UPDATE USING (public.app_current_role() IN ('admin', 'owner'))
  WITH CHECK (public.app_current_role() IN ('admin', 'owner'));

-- ============================================================================
-- 6. SEMILLA DE CONFIGURACIÓN
-- ============================================================================

INSERT INTO public.configuracion (clave, valor, descripcion)
VALUES
  ('precio_unitario_premio', '2.0'::jsonb, 'Precio unitario full (USD) para pedidos a crédito con opción a premio'),
  ('unidades_minimas_premio', '42'::jsonb, 'Cantidad mínima de unidades por bloque para optar a premio en stock')
ON CONFLICT (clave) DO NOTHING;
