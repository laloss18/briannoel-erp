-- ============================================================================
-- Migration 0019: Supervisor Portfolio Transfers (traspasos_cartera) &
-- Server-Authority Promoter Overdue Block (OVERDUE_BALANCE_BLOCKED)
-- ============================================================================

-- 1. PORTFOLIO TRANSFERS TABLE
CREATE TABLE IF NOT EXISTS public.traspasos_cartera (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cliente_id UUID NOT NULL REFERENCES public.clientes(id) ON DELETE RESTRICT,
  supervisor_origen_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  supervisor_destino_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  activo BOOLEAN NOT NULL DEFAULT true,
  autorizado_por UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  motivo TEXT NOT NULL CHECK (char_length(trim(motivo)) >= 3),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_traspasos_cartera_cliente_activo
  ON public.traspasos_cartera (cliente_id)
  WHERE activo = true;

CREATE INDEX IF NOT EXISTS idx_traspasos_cartera_destino_activo
  ON public.traspasos_cartera (supervisor_destino_id, cliente_id)
  WHERE activo = true;

ALTER TABLE public.traspasos_cartera ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "traspasos_cartera_select" ON public.traspasos_cartera;
CREATE POLICY "traspasos_cartera_select" ON public.traspasos_cartera
FOR SELECT TO authenticated
USING (
  (select public.app_current_role()) IN ('admin', 'owner')
  OR (
    (select public.app_current_role()) = 'supervisor'
    AND (
      supervisor_destino_id = (select auth.uid())
      OR supervisor_origen_id = (select auth.uid())
    )
  )
);

DROP POLICY IF EXISTS "traspasos_cartera_insert_admin" ON public.traspasos_cartera;
CREATE POLICY "traspasos_cartera_insert_admin" ON public.traspasos_cartera
FOR INSERT TO authenticated
WITH CHECK ((select public.app_current_role()) IN ('admin', 'owner'));

DROP POLICY IF EXISTS "traspasos_cartera_update_admin" ON public.traspasos_cartera;
CREATE POLICY "traspasos_cartera_update_admin" ON public.traspasos_cartera
FOR UPDATE TO authenticated
USING ((select public.app_current_role()) IN ('admin', 'owner'))
WITH CHECK ((select public.app_current_role()) IN ('admin', 'owner'));

DROP TRIGGER IF EXISTS trg_audit_traspasos_cartera ON public.traspasos_cartera;
CREATE TRIGGER trg_audit_traspasos_cartera
AFTER INSERT OR UPDATE OR DELETE ON public.traspasos_cartera
FOR EACH ROW EXECUTE FUNCTION public.fn_audit_row_change();

-- 2. INDEXED HELPER FOR TRANSFERRED CLIENTS
CREATE OR REPLACE FUNCTION public.is_my_supervised_client(p_cliente_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.traspasos_cartera t
    WHERE t.cliente_id = p_cliente_id
      AND t.supervisor_destino_id = auth.uid()
      AND t.activo = true
  );
$$;

REVOKE EXECUTE ON FUNCTION public.is_my_supervised_client(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_my_supervised_client(UUID) TO authenticated;

-- 3. EXTEND RLS VISIBILITY FOR SUPERVISOR TRANSFERS (FULL CLIENT HISTORY)
DROP POLICY IF EXISTS "pedidos_read_by_role" ON public.pedidos;
CREATE POLICY "pedidos_read_by_role" ON public.pedidos
FOR SELECT TO authenticated
USING (
  (select public.app_current_role()) IN ('admin', 'owner')
  OR (
    (select public.app_current_role()) = 'supervisor'
    AND (
      supervisor_id = (select auth.uid())
      OR promotor_id = (select auth.uid())
      OR (estado = 'captado' AND supervisor_id IS NULL)
      OR public.is_my_supervised_client(cliente_id)
    )
  )
  OR (
    (select public.app_current_role()) = 'promotor'
    AND promotor_id = (select auth.uid())
  )
  OR (
    (select public.app_current_role()) = 'cobrador'
    AND cobrador_asignado_id = (select auth.uid())
    AND deuda_estado = 'vencido'
  )
  OR (
    (select public.app_current_role()) = 'almacen'
    AND estado IN ('evaluado', 'entregado')
  )
);

DROP POLICY IF EXISTS "cobros_read_by_role" ON public.cobros;
CREATE POLICY "cobros_read_by_role" ON public.cobros
FOR SELECT TO authenticated
USING (
  (select public.app_current_role()) IN ('admin', 'owner')
  OR (
    (select public.app_current_role()) = 'supervisor'
    AND (
      supervisor_id = (select auth.uid())
      OR registrado_por = (select auth.uid())
      OR public.is_my_supervised_client(cliente_id)
    )
  )
  OR (
    (select public.app_current_role()) = 'cobrador'
    AND (
      cobrador_id = (select auth.uid())
      OR registrado_por = (select auth.uid())
      OR public.is_my_client(cliente_id)
    )
  )
);

-- 4. ATOMIC PORTFOLIO TRANSFER RPC
CREATE OR REPLACE FUNCTION public.rpc_transfer_customer_portfolio(
  p_cliente_ids UUID[],
  p_supervisor_destino_id UUID,
  p_motivo TEXT
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_caller_id UUID := auth.uid();
  v_caller_role TEXT := public.app_current_role()::TEXT;
  v_target_valid BOOLEAN;
  v_cliente_id UUID;
  v_prev_supervisor_id UUID;
  v_count INTEGER := 0;
BEGIN
  IF v_caller_id IS NULL OR v_caller_role NOT IN ('owner', 'admin') THEN
    RAISE EXCEPTION 'Solo owner o admin pueden traspasar cartera de clientes.';
  END IF;

  IF p_cliente_ids IS NULL OR array_length(p_cliente_ids, 1) IS NULL THEN
    RAISE EXCEPTION 'Debes seleccionar al menos un cliente para traspasar.';
  END IF;

  IF p_motivo IS NULL OR char_length(trim(p_motivo)) < 3 THEN
    RAISE EXCEPTION 'Debes indicar un motivo válido (mínimo 3 caracteres).';
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = p_supervisor_destino_id
      AND activo = true
      AND estado_registro = 'aprobado'
      AND role IN ('supervisor', 'admin', 'owner')
  )
  INTO v_target_valid;

  IF NOT v_target_valid THEN
    RAISE EXCEPTION 'El supervisor destino debe estar activo y aprobado.';
  END IF;

  FOREACH v_cliente_id IN ARRAY p_cliente_ids
  LOOP
    SELECT t.supervisor_destino_id
    INTO v_prev_supervisor_id
    FROM public.traspasos_cartera t
    WHERE t.cliente_id = v_cliente_id
      AND t.activo = true
    LIMIT 1;

    IF v_prev_supervisor_id IS NULL THEN
      SELECT p.supervisor_id
      INTO v_prev_supervisor_id
      FROM public.pedidos p
      WHERE p.cliente_id = v_cliente_id
        AND p.deleted_at IS NULL
        AND p.supervisor_id IS NOT NULL
      ORDER BY p.fecha_pedido DESC
      LIMIT 1;
    END IF;

    UPDATE public.traspasos_cartera
    SET activo = false, updated_at = now()
    WHERE cliente_id = v_cliente_id
      AND activo = true;

    INSERT INTO public.traspasos_cartera (
      cliente_id,
      supervisor_origen_id,
      supervisor_destino_id,
      activo,
      autorizado_por,
      motivo
    )
    VALUES (
      v_cliente_id,
      v_prev_supervisor_id,
      p_supervisor_destino_id,
      true,
      v_caller_id,
      trim(p_motivo)
    );

    v_count := v_count + 1;
  END LOOP;

  RETURN v_count;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.rpc_transfer_customer_portfolio(UUID[], UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.rpc_transfer_customer_portfolio(UUID[], UUID, TEXT) TO authenticated;

-- 5. SERVER-AUTHORITY OVERDUE BALANCE BLOCK FOR PROMOTERS
CREATE OR REPLACE FUNCTION public.fn_guard_promoter_overdue_customer()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_role TEXT := public.app_current_role()::TEXT;
  v_has_overdue BOOLEAN := false;
BEGIN
  IF v_role = 'promotor' THEN
    SELECT EXISTS (
      SELECT 1
      FROM public.pedidos p
      WHERE p.cliente_id = NEW.cliente_id
        AND p.deleted_at IS NULL
        AND p.estado <> 'cancelado'
        AND p.deuda_estado = 'vencido'
    )
    INTO v_has_overdue;

    IF v_has_overdue THEN
      RAISE EXCEPTION 'OVERDUE_BALANCE_BLOCKED: El cliente tiene deuda vencida y requiere autorización de supervisor o administrador.'
        USING ERRCODE = 'P0001';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.fn_guard_promoter_overdue_customer() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_00_guard_promoter_overdue_customer ON public.pedidos;
CREATE TRIGGER trg_00_guard_promoter_overdue_customer
BEFORE INSERT ON public.pedidos
FOR EACH ROW EXECUTE FUNCTION public.fn_guard_promoter_overdue_customer();
