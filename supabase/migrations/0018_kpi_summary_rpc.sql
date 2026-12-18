-- ============================================================================
-- Migration 0018: Server-Side KPI Summary RPC (kpis_diarios + Live Today)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.rpc_kpi_summary(
  p_desde DATE,
  p_hasta DATE,
  p_zona_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_today DATE := (now() AT TIME ZONE 'America/Caracas')::DATE;
  v_closed_until DATE := LEAST(p_hasta, v_today - 1);
  v_has_closed_kpis BOOLEAN := false;
  v_closed_ventas NUMERIC(14,2) := 0;
  v_closed_cobros NUMERIC(14,2) := 0;
  v_live_desde DATE;
  v_live_ventas NUMERIC(14,2) := 0;
  v_live_cobros NUMERIC(14,2) := 0;
  v_pedidos_count INTEGER := 0;
  v_cartera_vencida NUMERIC(14,2) := 0;
  v_clientes_activos INTEGER := 0;
BEGIN
  IF p_desde > p_hasta THEN
    RAISE EXCEPTION 'p_desde (%) cannot be after p_hasta (%)', p_desde, p_hasta;
  END IF;

  -- 1. Use pre-aggregated kpis_diarios for closed days when unfiltered by zone
  IF p_zona_id IS NULL AND p_desde <= v_closed_until THEN
    SELECT
      COUNT(*) > 0,
      COALESCE(SUM(CASE WHEN tipo_kpi = 'ventas' THEN valor ELSE 0 END), 0),
      COALESCE(SUM(CASE WHEN tipo_kpi = 'cobranza' THEN valor ELSE 0 END), 0)
    INTO v_has_closed_kpis, v_closed_ventas, v_closed_cobros
    FROM public.kpis_diarios
    WHERE fecha BETWEEN p_desde AND v_closed_until
      AND user_id IS NULL;
  END IF;

  v_live_desde := CASE WHEN v_has_closed_kpis THEN v_today ELSE p_desde END;

  -- 2. Live calculation from RLS-protected pedidos & cobros
  SELECT
    COUNT(*)::INTEGER,
    COALESCE(SUM(p.monto_total_usd), 0)
  INTO v_pedidos_count, v_live_ventas
  FROM public.pedidos p
  LEFT JOIN public.clientes c ON c.id = p.cliente_id
  WHERE p.deleted_at IS NULL
    AND p.estado <> 'cancelado'
    AND (p.fecha_pedido AT TIME ZONE 'America/Caracas')::DATE BETWEEN p_desde AND p_hasta
    AND (p_zona_id IS NULL OR c.zona_id = p_zona_id);

  IF v_live_desde <= p_hasta THEN
    SELECT
      COALESCE(SUM(co.monto_usd), 0)
    INTO v_live_cobros
    FROM public.cobros co
    LEFT JOIN public.clientes c ON c.id = co.cliente_id
    WHERE co.deleted_at IS NULL
      AND (co.fecha_cobro AT TIME ZONE 'America/Caracas')::DATE BETWEEN v_live_desde AND p_hasta
      AND (p_zona_id IS NULL OR c.zona_id = p_zona_id);
  END IF;

  -- Recalculate sales strictly for [v_live_desde, p_hasta] when closed KPIs were used
  IF v_has_closed_kpis THEN
    IF v_live_desde <= p_hasta THEN
      SELECT COALESCE(SUM(p.monto_total_usd), 0)
      INTO v_live_ventas
      FROM public.pedidos p
      WHERE p.deleted_at IS NULL
        AND p.estado <> 'cancelado'
        AND (p.fecha_pedido AT TIME ZONE 'America/Caracas')::DATE BETWEEN v_live_desde AND p_hasta;
    ELSE
      v_live_ventas := 0;
    END IF;
  END IF;

  -- 3. Active overdue portfolio & active customers (current authoritative state)
  SELECT
    COALESCE(SUM(GREATEST(p.monto_total_usd - p.monto_pagado_usd - COALESCE(p.saldo_condonado_usd, 0), 0)), 0)
  INTO v_cartera_vencida
  FROM public.pedidos p
  LEFT JOIN public.clientes c ON c.id = p.cliente_id
  WHERE p.deleted_at IS NULL
    AND p.estado <> 'cancelado'
    AND p.deuda_estado = 'vencido'
    AND (p_zona_id IS NULL OR c.zona_id = p_zona_id);

  SELECT COUNT(*)::INTEGER
  INTO v_clientes_activos
  FROM public.clientes c
  WHERE c.deleted_at IS NULL
    AND c.activo = true
    AND (p_zona_id IS NULL OR c.zona_id = p_zona_id);

  RETURN jsonb_build_object(
    'desde', p_desde,
    'hasta', p_hasta,
    'generated_at', now(),
    'pedidos_count', v_pedidos_count,
    'ventas_usd', ROUND(v_closed_ventas + v_live_ventas, 2),
    'cobros_usd', ROUND(v_closed_cobros + v_live_cobros, 2),
    'cartera_vencida_usd', ROUND(v_cartera_vencida, 2),
    'clientes_activos', v_clientes_activos
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.rpc_kpi_summary(DATE, DATE, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.rpc_kpi_summary(DATE, DATE, UUID) TO authenticated;
