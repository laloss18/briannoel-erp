-- ============================================================================
-- Briannoel ERP — 0015_fix_prize_delivery_and_pricing_sync.sql
--
-- Corrige dos fallos críticos en pedidos con premio (ADR-44):
--   1. fn_pedidos_server_totals():
--      - Usa precisión NUMERIC(14,4) en v_official_price (evita redondeo de $1.4285).
--      - Considera NEW.con_premio (precio_base_credito_premio / precio_unitario_premio).
--      - Al cambiar NEW.con_premio en un UPDATE de pedido a crédito, actualiza
--        atómicamente las líneas activas de public.pedido_detalles ANTES de sumar
--        v_detalles_sub, evitando que los detalles viejos reviertan monto_total_usd
--        al sincronizar con Supabase.
--      - Conserva devoluciones con ajuste de deuda (ajusta_deuda = true), mora y abonos.
--   2. fn_pedido_detalles_recalc_order():
--      - Evita recursión cuando es disparado internamente desde fn_pedidos_server_totals().
--   3. trg_sync_prize_stock_on_redemption():
--      - Respeta configuracion.controlar_stock_premios (default false) al validar
--        existencias, permitiendo registrar entregas de premios sin bloquear por
--        stock=0 cuando el control estricto de inventario de premios está desactivado.
--
-- Totalmente idempotente.
-- ============================================================================

-- 1. Actualizar fn_pedidos_server_totals() con soporte para con_premio y recálculo atómico de líneas
CREATE OR REPLACE FUNCTION public.fn_pedidos_server_totals()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_role text;
  v_is_privileged boolean;
  v_official_price numeric(14,4);
  v_config_iva numeric(5,2);
  v_config_prize_price numeric(14,4);
  v_config_credit_price numeric(14,4);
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

  -- Tarifas globales de referencia desde configuracion
  SELECT NULLIF(c.valor #>> '{}', '')::numeric(14,4)
  INTO v_config_prize_price
  FROM public.configuracion c
  WHERE c.clave = 'precio_unitario_premio' AND c.deleted_at IS NULL
  LIMIT 1;
  IF v_config_prize_price IS NULL OR v_config_prize_price <= 0 THEN
    v_config_prize_price := 2.0000;
  END IF;

  SELECT NULLIF(c.valor #>> '{}', '')::numeric(14,4)
  INTO v_config_credit_price
  FROM public.configuracion c
  WHERE c.clave = 'precio_unitario_credito' AND c.deleted_at IS NULL
  LIMIT 1;
  IF v_config_credit_price IS NULL OR v_config_credit_price <= 0 THEN
    v_config_credit_price := 1.4285;
  END IF;

  -- Precio oficial desde productos o configuracion según tipo_venta y con_premio
  SELECT CASE
    WHEN NEW.tipo_venta = 'contado' THEN p.precio_base_contado
    WHEN COALESCE(NEW.con_premio, false) THEN COALESCE(p.precio_base_credito_premio, v_config_prize_price)
    ELSE p.precio_base_credito
  END
  INTO v_official_price
  FROM public.productos p
  WHERE p.nombre = NEW.producto AND p.deleted_at IS NULL
  LIMIT 1;

  IF v_official_price IS NULL THEN
    IF NEW.tipo_venta = 'contado' THEN
      SELECT NULLIF(c.valor #>> '{}', '')::numeric(14,4)
      INTO v_official_price
      FROM public.configuracion c
      WHERE c.clave = 'precio_unitario_contado' AND c.deleted_at IS NULL
      LIMIT 1;
    ELSIF COALESCE(NEW.con_premio, false) THEN
      v_official_price := v_config_prize_price;
    ELSE
      v_official_price := v_config_credit_price;
    END IF;
  END IF;

  IF v_official_price IS NULL OR v_official_price <= 0 THEN
    v_official_price := CASE
      WHEN NEW.tipo_venta = 'contado' THEN 1.7500
      WHEN COALESCE(NEW.con_premio, false) THEN v_config_prize_price
      ELSE v_config_credit_price
    END;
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
      IF NEW.tipo_venta IS DISTINCT FROM OLD.tipo_venta
        OR NEW.con_premio IS DISTINCT FROM OLD.con_premio
      THEN
        NEW.precio_unitario_usd := v_official_price;
      ELSE
        NEW.precio_unitario_usd := OLD.precio_unitario_usd;
      END IF;
    ELSIF NEW.precio_unitario_usd IS NULL OR NEW.precio_unitario_usd <= 0 THEN
      NEW.precio_unitario_usd := v_official_price;
    END IF;

    -- Si cambió la modalidad de premio en un pedido a crédito, sincronizar atómicamente
    -- las líneas activas de pedido_detalles ANTES de sumar v_detalles_sub.
    IF NEW.tipo_venta = 'credito' AND (NEW.con_premio IS DISTINCT FROM OLD.con_premio) THEN
      UPDATE public.pedido_detalles d
      SET
        precio_unitario_usd = ROUND(
          CASE
            WHEN COALESCE(NEW.con_premio, false)
              THEN COALESCE(p.precio_base_credito_premio, v_config_prize_price)
            ELSE COALESCE(p.precio_base_credito, v_config_credit_price)
          END,
          4
        ),
        subtotal_usd = ROUND(
          d.cantidad * ROUND(
            CASE
              WHEN COALESCE(NEW.con_premio, false)
                THEN COALESCE(p.precio_base_credito_premio, v_config_prize_price)
              ELSE COALESCE(p.precio_base_credito, v_config_credit_price)
            END,
            4
          ),
          2
        ),
        updated_at = now()
      FROM public.productos p
      WHERE d.pedido_id = NEW.id
        AND d.deleted_at IS NULL
        AND p.id = d.producto_id;

      -- Líneas sin producto coincidente en catálogo: usar tarifa global
      UPDATE public.pedido_detalles d
      SET
        precio_unitario_usd = CASE
          WHEN COALESCE(NEW.con_premio, false) THEN v_config_prize_price
          ELSE v_config_credit_price
        END,
        subtotal_usd = ROUND(
          d.cantidad * CASE
            WHEN COALESCE(NEW.con_premio, false) THEN v_config_prize_price
            ELSE v_config_credit_price
          END,
          2
        ),
        updated_at = now()
      WHERE d.pedido_id = NEW.id
        AND d.deleted_at IS NULL
        AND NOT EXISTS (
          SELECT 1 FROM public.productos p WHERE p.id = d.producto_id
        );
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
    IF TG_OP = 'UPDATE' AND (NEW.con_premio IS DISTINCT FROM OLD.con_premio) THEN
      NEW.precio_unitario_usd := ROUND(v_detalles_sub / v_detalles_qty, 4);
    END IF;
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

-- 2. Evitar recursión cuando fn_pedidos_server_totals() actualiza pedido_detalles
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
  IF pg_trigger_depth() > 1 THEN
    RETURN COALESCE(NEW, OLD);
  END IF;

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
    WHERE id = v_pedido_id
      AND (
        cantidad IS DISTINCT FROM v_cantidad
        OR subtotal_usd IS DISTINCT FROM ROUND(v_subtotal, 2)
      );
  END IF;

  RETURN COALESCE(NEW, OLD);
END;
$$;

-- 3. Respetar configuracion.controlar_stock_premios al registrar entregas de premios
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
  v_track_stock BOOLEAN := false;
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

    SELECT COALESCE((valor #>> '{}')::INTEGER, 42) INTO v_min_units
    FROM public.configuracion WHERE clave = 'unidades_minimas_premio' AND deleted_at IS NULL LIMIT 1;

    SELECT COALESCE((valor #>> '{}')::BOOLEAN, false) INTO v_track_stock
    FROM public.configuracion WHERE clave = 'controlar_stock_premios' AND deleted_at IS NULL LIMIT 1;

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
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Premio seleccionado no encontrado' USING ERRCODE = '23514';
    END IF;
    IF v_track_stock AND v_prize.stock_actual < NEW.cantidad THEN
      RAISE EXCEPTION 'Stock insuficiente para el premio seleccionado' USING ERRCODE = '23514';
    END IF;

    UPDATE public.premios
    SET stock_actual = CASE
          WHEN v_track_stock THEN stock_actual - NEW.cantidad
          ELSE GREATEST(0, stock_actual - NEW.cantidad)
        END,
        version = version + 1,
        updated_at = now()
    WHERE id = NEW.premio_id;

    INSERT INTO public.premios_stock_movimientos (
      premio_id, tipo_movimiento, cantidad, pedido_id, canje_id, registrado_por, notas
    ) VALUES (
      NEW.premio_id, 'canje', -NEW.cantidad, NEW.pedido_id, NEW.id, NEW.registrado_por,
      'Entrega de premio registrada en pedido'
    );

    RETURN NEW;
  ELSIF TG_OP = 'UPDATE' THEN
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
        COALESCE(NEW.motivo_anulacion, 'Anulación de entrega de premio')
      );
    END IF;
    RETURN NEW;
  END IF;

  RETURN NEW;
END;
$$;

-- Re-aplicar revocación de ejecución directa vía PostgREST RPC (ADR-46)
REVOKE ALL ON FUNCTION public.fn_pedidos_server_totals() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.fn_pedido_detalles_recalc_order() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.trg_sync_prize_stock_on_redemption() FROM PUBLIC, anon, authenticated;
