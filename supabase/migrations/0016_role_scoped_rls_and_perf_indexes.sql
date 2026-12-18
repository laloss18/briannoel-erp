-- ============================================================================
-- Briannoel ERP — 0016_role_scoped_rls_and_perf_indexes.sql
--
-- 1. Endurece RLS por rol para reducir el volumen sincronizado por usuario:
--    - owner / admin: acceso total.
--    - supervisor: todos los clientes, sus propios pedidos (supervisor_id o
--      promotor_id) + pedidos 'captado' sin supervisor asignado, y solo sus
--      propios cobros (supervisor_id o registrado_por).
--    - promotor: solo sus clientes y pedidos (0 cobros/finanzas).
--    - cobrador: solo clientes/pedidos vencidos asignados y sus cobros.
--    - almacen: stock, premios, arqueos y pedidos evaluados/entregados.
-- 2. Elimina la política redundante abierta `read_pedido_detalles` y acota
--    `pedido_detalles` y `pedidos_historial` a pedidos visibles por RLS.
-- 3. Agrega índices compuestos para acelerar consultas RLS y paginación por id.
-- Totalmente idempotente.
-- ============================================================================

-- 1. Pedidos: supervisor solo ve los suyos + captados sin asignar; almacen ve evaluado/entregado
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

-- 2. Cobros: supervisor solo ve sus cobros (supervisor_id o registrado_por)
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

-- 3. Pedido detalles: heredar visibilidad de public.pedidos (cierra fuga de read_pedido_detalles)
DROP POLICY IF EXISTS "read_pedido_detalles" ON public.pedido_detalles;
DROP POLICY IF EXISTS "pedido_detalles_select" ON public.pedido_detalles;
CREATE POLICY "pedido_detalles_select" ON public.pedido_detalles
FOR SELECT TO authenticated
USING (
  (select public.app_current_role()) IN ('admin', 'owner')
  OR EXISTS (
    SELECT 1
    FROM public.pedidos p
    WHERE p.id = pedido_detalles.pedido_id
      AND p.deleted_at IS NULL
  )
);

-- 4. Pedidos historial: heredar visibilidad de public.pedidos
DROP POLICY IF EXISTS "historial_read_by_role" ON public.pedidos_historial;
CREATE POLICY "historial_read_by_role" ON public.pedidos_historial
FOR SELECT TO authenticated
USING (
  (select public.app_current_role()) IN ('admin', 'owner')
  OR EXISTS (
    SELECT 1
    FROM public.pedidos p
    WHERE p.id = pedidos_historial.pedido_id
      AND p.deleted_at IS NULL
  )
);

-- 5. Índices compuestos para acelerar filtros RLS y paginación por id
CREATE INDEX IF NOT EXISTS idx_pedidos_supervisor_id_id
  ON public.pedidos (supervisor_id, id)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_pedidos_promotor_id_id
  ON public.pedidos (promotor_id, id)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_pedidos_captado_unassigned
  ON public.pedidos (id)
  WHERE estado = 'captado' AND supervisor_id IS NULL AND deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_cobros_supervisor_id_id
  ON public.cobros (supervisor_id, id)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_cobros_registrado_por_id
  ON public.cobros (registrado_por, id)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_cobros_cobrador_id_id
  ON public.cobros (cobrador_id, id)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_cobros_fecha_cobro
  ON public.cobros (fecha_cobro DESC)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_pedido_detalles_pedido_id
  ON public.pedido_detalles (pedido_id);

CREATE INDEX IF NOT EXISTS idx_pedidos_historial_pedido_id
  ON public.pedidos_historial (pedido_id, created_at);
