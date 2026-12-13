-- ============================================================================
-- Migration 0014: Server-Authoritative Order Correlative & Sequence Sync
-- Fixes [23505] duplicate key violations on idx_pedidos_numero_pedido caused
-- by client-side provisional numbering colliding with soft-deleted or
-- RLS-hidden orders, and ensures pedidos_numero_pedido_seq never lags behind
-- MAX(numero_pedido).
-- ============================================================================

CREATE SEQUENCE IF NOT EXISTS public.pedidos_numero_pedido_seq START WITH 1 INCREMENT BY 1;

ALTER TABLE public.pedidos
  ALTER COLUMN numero_pedido SET DEFAULT nextval('public.pedidos_numero_pedido_seq');

-- Advance sequence past current max across ALL rows (including soft-deleted)
SELECT setval(
  'public.pedidos_numero_pedido_seq',
  GREATEST(COALESCE((SELECT MAX(numero_pedido) FROM public.pedidos), 0), 1),
  COALESCE((SELECT MAX(numero_pedido) FROM public.pedidos), 0) > 0
);

-- Server-authoritative correlative guard:
-- - Assigns nextval() when numero_pedido is null, non-positive, or collides with
--   an existing order (including soft-deleted or RLS-hidden rows).
-- - Keeps pedidos_numero_pedido_seq ahead of any explicitly inserted value.
CREATE OR REPLACE FUNCTION public.fn_pedidos_assign_numero_pedido()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_seq_last BIGINT;
BEGIN
  IF NEW.numero_pedido IS NULL
     OR NEW.numero_pedido <= 0
     OR EXISTS (
       SELECT 1
       FROM public.pedidos p
       WHERE p.numero_pedido = NEW.numero_pedido
         AND p.id <> NEW.id
     )
  THEN
    LOOP
      NEW.numero_pedido := nextval('public.pedidos_numero_pedido_seq');
      EXIT WHEN NOT EXISTS (
        SELECT 1
        FROM public.pedidos p
        WHERE p.numero_pedido = NEW.numero_pedido
          AND p.id <> NEW.id
      );
    END LOOP;
  ELSE
    SELECT last_value
      INTO v_seq_last
      FROM pg_sequences
     WHERE schemaname = 'public'
       AND sequencename = 'pedidos_numero_pedido_seq';

    IF v_seq_last IS NULL OR NEW.numero_pedido > v_seq_last THEN
      PERFORM setval('public.pedidos_numero_pedido_seq', NEW.numero_pedido, true);
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.fn_pedidos_assign_numero_pedido()
FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_00_pedidos_assign_numero_pedido ON public.pedidos;
CREATE TRIGGER trg_00_pedidos_assign_numero_pedido
  BEFORE INSERT ON public.pedidos
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_pedidos_assign_numero_pedido();
