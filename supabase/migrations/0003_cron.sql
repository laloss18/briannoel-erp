-- ============================================================================
-- Briannoel ERP — 0003_cron.sql
-- Jobs programados con pg_cron (ADR-18, ADR-30, ADR-31, ADR-34)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pg_cron;

-- 1. Marcar pedidos vencidos diariamente
CREATE OR REPLACE FUNCTION public.job_marcar_pedidos_vencidos()
RETURNS void LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  UPDATE public.pedidos
  SET deuda_estado = 'vencido',
      updated_at = now(),
      version = version + 1
  WHERE deleted_at IS NULL
    AND estado = 'entregado'
    AND deuda_estado IN ('pendiente', 'pagando')
    AND fecha_vencimiento < now()
    AND (monto_total_usd - monto_pagado_usd) > 0;
END;
$$;

-- 2. Convertir pedidos de contado impagos tras ventana de 3 días (ADR-30)
CREATE OR REPLACE FUNCTION public.job_convertir_contado_vencido()
RETURNS void LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  UPDATE public.pedidos
  SET tipo_venta_original = 'contado',
      tipo_venta = 'credito',
      convertido_a_credito_at = now(),
      dias_credito = 15,
      fecha_vencimiento = COALESCE(fecha_entrega, fecha_pedido) + INTERVAL '15 days',
      updated_at = now(),
      version = version + 1
  WHERE deleted_at IS NULL
    AND estado = 'entregado'
    AND tipo_venta = 'contado'
    AND COALESCE(fecha_entrega, fecha_pedido) + INTERVAL '3 days' < now()
    AND (monto_total_usd - monto_pagado_usd) > 0;
END;
$$;

-- 3. Aplicar recargo único por mora (16%) al cumplir 6 días vencido (ADR-18, ADR-34)
CREATE OR REPLACE FUNCTION public.job_aplicar_recargo_mora()
RETURNS void LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  UPDATE public.pedidos
  SET recargo_mora_usd = ROUND(GREATEST(0, subtotal_usd - descuento_usd) * 0.16, 2),
      monto_total_usd = GREATEST(0, subtotal_usd - descuento_usd) + ROUND(GREATEST(0, subtotal_usd - descuento_usd) * 0.16, 2),
      updated_at = now(),
      version = version + 1
  WHERE deleted_at IS NULL
    AND estado = 'entregado'
    AND deuda_estado = 'vencido'
    AND recargo_mora_usd = 0
    AND fecha_vencimiento + INTERVAL '6 days' <= now()
    AND (monto_total_usd - monto_pagado_usd) > 0;
END;
$$;

-- 4. Inactivar clientes con >15 días sin pedidos y sin saldo pendiente por cobrar
CREATE OR REPLACE FUNCTION public.job_inactivar_clientes()
RETURNS void LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  UPDATE public.clientes c
  SET activo = false,
      updated_at = now(),
      version = c.version + 1
  WHERE c.deleted_at IS NULL
    AND c.activo = true
    AND c.created_at < now() - INTERVAL '15 days'
    AND NOT EXISTS (
      SELECT 1 FROM public.pedidos p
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
