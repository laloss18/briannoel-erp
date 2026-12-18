-- ============================================================================
-- Migration 0012: Production Security, RLS Performance & Schema Hardening
-- Idempotent hardening script covering:
--   1. Removal of orphan non-ERP prototype tables & legacy RPC functions
--   2. Explicit search_path & execution revocations on internal triggers
--   3. RLS initplan optimization ((select auth.uid()) / (select app_current_role()))
--      and consolidation of overlapping permissive policies
--   4. Covering B-tree indexes on high-traffic foreign keys
-- ============================================================================

-- ============================================================================
-- 1. DROP ORPHAN PROTOTYPE TABLES & LEGACY RPC FUNCTIONS
-- ============================================================================

DROP TABLE IF EXISTS public.demo_clients CASCADE;
DROP TABLE IF EXISTS public.server_records CASCADE;

DROP FUNCTION IF EXISTS public.admin_check_roles(text[]);
DROP FUNCTION IF EXISTS public.admin_check_username(text);
DROP FUNCTION IF EXISTS public.admin_create_app_user(text, text, text, text[], text);
DROP FUNCTION IF EXISTS public.admin_deactivate_app_user(uuid);
DROP FUNCTION IF EXISTS public.admin_list_app_users();
DROP FUNCTION IF EXISTS public.admin_reactivate_app_user(uuid);
DROP FUNCTION IF EXISTS public.admin_set_app_user_password(uuid, text);
DROP FUNCTION IF EXISTS public.admin_update_app_user(uuid, text, text[], text, boolean);
DROP FUNCTION IF EXISTS public.app_role_for(uuid);
DROP FUNCTION IF EXISTS public.app_users_sanitize_username(text);
DROP FUNCTION IF EXISTS public.app_users_unique_username(text);
DROP FUNCTION IF EXISTS public.is_app_admin();
DROP FUNCTION IF EXISTS public.pull_delta(text, timestamp with time zone);
DROP FUNCTION IF EXISTS public.push_bulk(jsonb);
DROP FUNCTION IF EXISTS public.server_now();
DROP FUNCTION IF EXISTS public.set_app_user_roles(text, text[]);
DROP FUNCTION IF EXISTS public.upsert_app_user(uuid, text, text, text[], boolean, text);
DROP FUNCTION IF EXISTS public.upsert_record(text, text, jsonb, timestamp with time zone, timestamp with time zone, timestamp with time zone, text);
DROP FUNCTION IF EXISTS public.upsert_record(text, uuid, jsonb, timestamp with time zone, timestamp with time zone, timestamp with time zone, uuid);

-- ============================================================================
-- 2. HARDEN TRIGGER FUNCTIONS (IMMUTABLE search_path & REVOKE DIRECT RPC)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.trg_set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.trg_guard_pedido_prize_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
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

CREATE OR REPLACE FUNCTION public.trg_guard_cliente_concesion_column()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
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

-- Trigger functions are executed internally by PostgreSQL and must never be called via PostgREST RPC
REVOKE EXECUTE ON FUNCTION
  public.fn_bump_version(),
  public.fn_clientes_role_guard(),
  public.fn_cobros_audit_edit(),
  public.fn_cobros_recalc_pedido(),
  public.fn_devoluciones_recalc_pedido(),
  public.fn_pedido_detalles_recalc_order(),
  public.fn_pedidos_role_guard(),
  public.fn_pedidos_server_totals(),
  public.trg_set_updated_at(),
  public.trg_guard_pedido_prize_columns(),
  public.trg_guard_cliente_concesion_column(),
  public.trg_sync_prize_stock_on_redemption()
FROM PUBLIC, anon, authenticated;

-- Guarded revoke for handle_new_auth_user() which is created in migration 0013
DO $$
BEGIN
  IF to_regprocedure('public.handle_new_auth_user()') IS NOT NULL THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.handle_new_auth_user() FROM PUBLIC, anon, authenticated';
  END IF;
END
$$;

-- ============================================================================
-- 3. CONSOLIDATE RLS POLICIES & OPTIMIZE INITPLAN CALLS
-- ============================================================================

-- 3.1 profiles
DROP POLICY IF EXISTS "admins_manage_profiles" ON public.profiles;
DROP POLICY IF EXISTS "profiles_read_self" ON public.profiles;
DROP POLICY IF EXISTS "profiles_select" ON public.profiles;
DROP POLICY IF EXISTS "profiles_insert_admin" ON public.profiles;
DROP POLICY IF EXISTS "profiles_update_admin" ON public.profiles;
DROP POLICY IF EXISTS "profiles_delete_admin" ON public.profiles;

CREATE POLICY "profiles_select" ON public.profiles
FOR SELECT TO authenticated
USING (
  id = (select auth.uid())
  OR (select public.app_current_role()) IN ('admin', 'owner', 'supervisor')
);

CREATE POLICY "profiles_insert_admin" ON public.profiles
FOR INSERT TO authenticated
WITH CHECK ((select public.app_current_role()) IN ('admin', 'owner'));

CREATE POLICY "profiles_update_admin" ON public.profiles
FOR UPDATE TO authenticated
USING ((select public.app_current_role()) IN ('admin', 'owner'))
WITH CHECK ((select public.app_current_role()) IN ('admin', 'owner'));

CREATE POLICY "profiles_delete_admin" ON public.profiles
FOR DELETE TO authenticated
USING ((select public.app_current_role()) IN ('admin', 'owner'));

-- 3.2 estados
DROP POLICY IF EXISTS "estados_admin" ON public.estados;
DROP POLICY IF EXISTS "estados_read" ON public.estados;
DROP POLICY IF EXISTS "estados_insert_admin" ON public.estados;
DROP POLICY IF EXISTS "estados_update_admin" ON public.estados;
DROP POLICY IF EXISTS "estados_delete_admin" ON public.estados;

CREATE POLICY "estados_read" ON public.estados
FOR SELECT TO authenticated
USING (true);

CREATE POLICY "estados_insert_admin" ON public.estados
FOR INSERT TO authenticated
WITH CHECK ((select public.app_current_role()) IN ('admin', 'owner'));

CREATE POLICY "estados_update_admin" ON public.estados
FOR UPDATE TO authenticated
USING ((select public.app_current_role()) IN ('admin', 'owner'))
WITH CHECK ((select public.app_current_role()) IN ('admin', 'owner'));

CREATE POLICY "estados_delete_admin" ON public.estados
FOR DELETE TO authenticated
USING ((select public.app_current_role()) IN ('admin', 'owner'));

-- 3.3 municipios
DROP POLICY IF EXISTS "municipios_admin" ON public.municipios;
DROP POLICY IF EXISTS "municipios_read" ON public.municipios;
DROP POLICY IF EXISTS "municipios_insert_admin" ON public.municipios;
DROP POLICY IF EXISTS "municipios_update_admin" ON public.municipios;
DROP POLICY IF EXISTS "municipios_delete_admin" ON public.municipios;

CREATE POLICY "municipios_read" ON public.municipios
FOR SELECT TO authenticated
USING (true);

CREATE POLICY "municipios_insert_admin" ON public.municipios
FOR INSERT TO authenticated
WITH CHECK ((select public.app_current_role()) IN ('admin', 'owner'));

CREATE POLICY "municipios_update_admin" ON public.municipios
FOR UPDATE TO authenticated
USING ((select public.app_current_role()) IN ('admin', 'owner'))
WITH CHECK ((select public.app_current_role()) IN ('admin', 'owner'));

CREATE POLICY "municipios_delete_admin" ON public.municipios
FOR DELETE TO authenticated
USING ((select public.app_current_role()) IN ('admin', 'owner'));

-- 3.4 zonas
DROP POLICY IF EXISTS "staff_manage_zonas" ON public.zonas;
DROP POLICY IF EXISTS "zonas_read" ON public.zonas;
DROP POLICY IF EXISTS "zonas_insert_staff" ON public.zonas;
DROP POLICY IF EXISTS "zonas_update_staff" ON public.zonas;
DROP POLICY IF EXISTS "zonas_delete_staff" ON public.zonas;

CREATE POLICY "zonas_read" ON public.zonas
FOR SELECT TO authenticated
USING (true);

CREATE POLICY "zonas_insert_staff" ON public.zonas
FOR INSERT TO authenticated
WITH CHECK ((select public.app_current_role()) IN ('supervisor', 'admin', 'owner'));

CREATE POLICY "zonas_update_staff" ON public.zonas
FOR UPDATE TO authenticated
USING ((select public.app_current_role()) IN ('supervisor', 'admin', 'owner'))
WITH CHECK ((select public.app_current_role()) IN ('supervisor', 'admin', 'owner'));

CREATE POLICY "zonas_delete_staff" ON public.zonas
FOR DELETE TO authenticated
USING ((select public.app_current_role()) IN ('supervisor', 'admin', 'owner'));

-- 3.5 productos
DROP POLICY IF EXISTS "admin_manage_productos" ON public.productos;
DROP POLICY IF EXISTS "read_productos" ON public.productos;
DROP POLICY IF EXISTS "productos_insert_admin" ON public.productos;
DROP POLICY IF EXISTS "productos_update_admin" ON public.productos;
DROP POLICY IF EXISTS "productos_delete_admin" ON public.productos;

CREATE POLICY "read_productos" ON public.productos
FOR SELECT TO authenticated
USING (true);

CREATE POLICY "productos_insert_admin" ON public.productos
FOR INSERT TO authenticated
WITH CHECK ((select public.app_current_role()) IN ('admin', 'owner'));

CREATE POLICY "productos_update_admin" ON public.productos
FOR UPDATE TO authenticated
USING ((select public.app_current_role()) IN ('admin', 'owner'))
WITH CHECK ((select public.app_current_role()) IN ('admin', 'owner'));

CREATE POLICY "productos_delete_admin" ON public.productos
FOR DELETE TO authenticated
USING ((select public.app_current_role()) IN ('admin', 'owner'));

-- 3.6 configuracion
DROP POLICY IF EXISTS "admin_write_config" ON public.configuracion;
DROP POLICY IF EXISTS "read_config" ON public.configuracion;
DROP POLICY IF EXISTS "config_insert_admin" ON public.configuracion;
DROP POLICY IF EXISTS "config_update_admin" ON public.configuracion;
DROP POLICY IF EXISTS "config_delete_admin" ON public.configuracion;

CREATE POLICY "read_config" ON public.configuracion
FOR SELECT TO authenticated
USING ((select public.app_current_role()) IN ('supervisor', 'cobrador', 'almacen', 'admin', 'owner'));

CREATE POLICY "config_insert_admin" ON public.configuracion
FOR INSERT TO authenticated
WITH CHECK ((select public.app_current_role()) IN ('admin', 'owner'));

CREATE POLICY "config_update_admin" ON public.configuracion
FOR UPDATE TO authenticated
USING ((select public.app_current_role()) IN ('admin', 'owner'))
WITH CHECK ((select public.app_current_role()) IN ('admin', 'owner'));

CREATE POLICY "config_delete_admin" ON public.configuracion
FOR DELETE TO authenticated
USING ((select public.app_current_role()) IN ('admin', 'owner'));

-- 3.7 tasas_cambio
DROP POLICY IF EXISTS "admin_write_tasas" ON public.tasas_cambio;
DROP POLICY IF EXISTS "read_tasas" ON public.tasas_cambio;
DROP POLICY IF EXISTS "tasas_insert_admin" ON public.tasas_cambio;
DROP POLICY IF EXISTS "tasas_update_admin" ON public.tasas_cambio;
DROP POLICY IF EXISTS "tasas_delete_admin" ON public.tasas_cambio;

CREATE POLICY "read_tasas" ON public.tasas_cambio
FOR SELECT TO authenticated
USING (true);

CREATE POLICY "tasas_insert_admin" ON public.tasas_cambio
FOR INSERT TO authenticated
WITH CHECK ((select public.app_current_role()) IN ('admin', 'owner'));

CREATE POLICY "tasas_update_admin" ON public.tasas_cambio
FOR UPDATE TO authenticated
USING ((select public.app_current_role()) IN ('admin', 'owner'))
WITH CHECK ((select public.app_current_role()) IN ('admin', 'owner'));

CREATE POLICY "tasas_delete_admin" ON public.tasas_cambio
FOR DELETE TO authenticated
USING ((select public.app_current_role()) IN ('admin', 'owner'));

-- 3.8 clientes
DROP POLICY IF EXISTS "clientes_read_by_role" ON public.clientes;
DROP POLICY IF EXISTS "clientes_insert_by_role" ON public.clientes;
DROP POLICY IF EXISTS "clientes_update_by_role" ON public.clientes;
DROP POLICY IF EXISTS "clientes_delete_admin" ON public.clientes;

CREATE POLICY "clientes_read_by_role" ON public.clientes
FOR SELECT TO authenticated
USING (
  (select public.app_current_role()) IN ('supervisor', 'admin', 'owner')
  OR ((select public.app_current_role()) = 'promotor' AND user_id = (select auth.uid()))
  OR ((select public.app_current_role()) = 'cobrador' AND public.is_my_client(id))
);

CREATE POLICY "clientes_insert_by_role" ON public.clientes
FOR INSERT TO authenticated
WITH CHECK (
  (select public.app_current_role()) IN ('supervisor', 'admin', 'owner')
  OR ((select public.app_current_role()) = 'promotor' AND user_id = (select auth.uid()))
);

CREATE POLICY "clientes_update_by_role" ON public.clientes
FOR UPDATE TO authenticated
USING (
  (select public.app_current_role()) IN ('supervisor', 'admin', 'owner')
  OR ((select public.app_current_role()) = 'promotor' AND user_id = (select auth.uid()))
)
WITH CHECK (
  (select public.app_current_role()) IN ('supervisor', 'admin', 'owner')
  OR ((select public.app_current_role()) = 'promotor' AND user_id = (select auth.uid()))
);

CREATE POLICY "clientes_delete_admin" ON public.clientes
FOR DELETE TO authenticated
USING ((select public.app_current_role()) IN ('admin', 'owner'));

-- 3.9 pedidos
DROP POLICY IF EXISTS "pedidos_read_by_role" ON public.pedidos;
DROP POLICY IF EXISTS "pedidos_delete_admin" ON public.pedidos;

CREATE POLICY "pedidos_read_by_role" ON public.pedidos
FOR SELECT TO authenticated
USING (
  (select public.app_current_role()) IN ('supervisor', 'admin', 'owner')
  OR ((select public.app_current_role()) = 'promotor' AND promotor_id = (select auth.uid()))
  OR (
    (select public.app_current_role()) = 'cobrador'
    AND cobrador_asignado_id = (select auth.uid())
    AND deuda_estado = 'vencido'
  )
);

CREATE POLICY "pedidos_delete_admin" ON public.pedidos
FOR DELETE TO authenticated
USING ((select public.app_current_role()) IN ('admin', 'owner'));

-- 3.10 pedidos_historial
DROP POLICY IF EXISTS "historial_read_by_role" ON public.pedidos_historial;
DROP POLICY IF EXISTS "historial_insert_staff" ON public.pedidos_historial;

CREATE POLICY "historial_read_by_role" ON public.pedidos_historial
FOR SELECT TO authenticated
USING (
  (select public.app_current_role()) IN ('supervisor', 'admin', 'owner')
  OR EXISTS (
    SELECT 1 FROM public.pedidos p
    WHERE p.id = pedidos_historial.pedido_id
      AND (p.promotor_id = (select auth.uid()) OR public.is_my_client(p.cliente_id))
  )
);

CREATE POLICY "historial_insert_staff" ON public.pedidos_historial
FOR INSERT TO authenticated
WITH CHECK ((select public.app_current_role()) IN ('supervisor', 'cobrador', 'admin', 'owner'));

-- 3.11 cobros
DROP POLICY IF EXISTS "cobros_read_by_role" ON public.cobros;
DROP POLICY IF EXISTS "cobros_update_owner_admin" ON public.cobros;

CREATE POLICY "cobros_read_by_role" ON public.cobros
FOR SELECT TO authenticated
USING (
  (select public.app_current_role()) IN ('supervisor', 'admin', 'owner')
  OR ((select public.app_current_role()) = 'cobrador' AND public.is_my_client(cliente_id))
);

CREATE POLICY "cobros_update_owner_admin" ON public.cobros
FOR UPDATE TO authenticated
USING ((select public.app_current_role()) IN ('owner', 'admin'))
WITH CHECK ((select public.app_current_role()) IN ('owner', 'admin'));

-- 3.12 stock_vehiculo (merge almacen read into stock_read_by_role)
DROP POLICY IF EXISTS "stock_read_by_role" ON public.stock_vehiculo;
DROP POLICY IF EXISTS "stock_vehiculo_read_almacen" ON public.stock_vehiculo;

CREATE POLICY "stock_read_by_role" ON public.stock_vehiculo
FOR SELECT TO authenticated
USING (
  (select public.app_current_role()) IN ('admin', 'owner', 'cobrador', 'almacen')
  OR ((select public.app_current_role()) = 'supervisor' AND supervisor_id = (select auth.uid()))
);

-- 3.13 devoluciones
DROP POLICY IF EXISTS "staff_manage_devoluciones" ON public.devoluciones;

CREATE POLICY "staff_manage_devoluciones" ON public.devoluciones
FOR ALL TO authenticated
USING (
  (select public.app_current_role()) IN ('supervisor', 'admin', 'owner')
  OR ((select public.app_current_role()) = 'cobrador' AND public.is_my_client(cliente_id))
)
WITH CHECK (
  (select public.app_current_role()) IN ('supervisor', 'admin', 'owner')
  OR ((select public.app_current_role()) = 'cobrador' AND public.is_my_client(cliente_id))
);

-- 3.14 visitas_programadas
DROP POLICY IF EXISTS "staff_manage_visitas" ON public.visitas_programadas;
DROP POLICY IF EXISTS "visitas_read_by_role" ON public.visitas_programadas;
DROP POLICY IF EXISTS "visitas_insert_staff" ON public.visitas_programadas;
DROP POLICY IF EXISTS "visitas_update_staff" ON public.visitas_programadas;
DROP POLICY IF EXISTS "visitas_delete_staff" ON public.visitas_programadas;

CREATE POLICY "visitas_read_by_role" ON public.visitas_programadas
FOR SELECT TO authenticated
USING (
  (select public.app_current_role()) IN ('supervisor', 'admin', 'owner')
  OR ((select public.app_current_role()) = 'cobrador' AND public.is_my_client(cliente_id))
);

CREATE POLICY "visitas_insert_staff" ON public.visitas_programadas
FOR INSERT TO authenticated
WITH CHECK ((select public.app_current_role()) IN ('supervisor', 'cobrador', 'admin', 'owner'));

CREATE POLICY "visitas_update_staff" ON public.visitas_programadas
FOR UPDATE TO authenticated
USING ((select public.app_current_role()) IN ('supervisor', 'cobrador', 'admin', 'owner'))
WITH CHECK ((select public.app_current_role()) IN ('supervisor', 'cobrador', 'admin', 'owner'));

CREATE POLICY "visitas_delete_staff" ON public.visitas_programadas
FOR DELETE TO authenticated
USING ((select public.app_current_role()) IN ('supervisor', 'cobrador', 'admin', 'owner'));

-- 3.15 recompensas
DROP POLICY IF EXISTS "admin_manage_recompensas" ON public.recompensas;
DROP POLICY IF EXISTS "recompensas_read_by_role" ON public.recompensas;
DROP POLICY IF EXISTS "recompensas_insert_admin" ON public.recompensas;
DROP POLICY IF EXISTS "recompensas_update_admin" ON public.recompensas;
DROP POLICY IF EXISTS "recompensas_delete_admin" ON public.recompensas;

CREATE POLICY "recompensas_read_by_role" ON public.recompensas
FOR SELECT TO authenticated
USING (
  (select public.app_current_role()) IN ('supervisor', 'admin', 'owner')
  OR beneficiario_id = (select auth.uid())
);

CREATE POLICY "recompensas_insert_admin" ON public.recompensas
FOR INSERT TO authenticated
WITH CHECK ((select public.app_current_role()) IN ('admin', 'owner'));

CREATE POLICY "recompensas_update_admin" ON public.recompensas
FOR UPDATE TO authenticated
USING ((select public.app_current_role()) IN ('admin', 'owner'))
WITH CHECK ((select public.app_current_role()) IN ('admin', 'owner'));

CREATE POLICY "recompensas_delete_admin" ON public.recompensas
FOR DELETE TO authenticated
USING ((select public.app_current_role()) IN ('admin', 'owner'));

-- 3.16 kpis_diarios
DROP POLICY IF EXISTS "admin_manage_kpis" ON public.kpis_diarios;
DROP POLICY IF EXISTS "kpis_read_by_role" ON public.kpis_diarios;
DROP POLICY IF EXISTS "kpis_insert_admin" ON public.kpis_diarios;
DROP POLICY IF EXISTS "kpis_update_admin" ON public.kpis_diarios;
DROP POLICY IF EXISTS "kpis_delete_admin" ON public.kpis_diarios;

CREATE POLICY "kpis_read_by_role" ON public.kpis_diarios
FOR SELECT TO authenticated
USING (
  (select public.app_current_role()) IN ('admin', 'owner')
  OR user_id = (select auth.uid())
  OR (
    (select public.app_current_role()) = 'supervisor'
    AND rol_origen IN ('supervisor', 'cobrador', 'promotor')
  )
);

CREATE POLICY "kpis_insert_admin" ON public.kpis_diarios
FOR INSERT TO authenticated
WITH CHECK ((select public.app_current_role()) IN ('admin', 'owner'));

CREATE POLICY "kpis_update_admin" ON public.kpis_diarios
FOR UPDATE TO authenticated
USING ((select public.app_current_role()) IN ('admin', 'owner'))
WITH CHECK ((select public.app_current_role()) IN ('admin', 'owner'));

CREATE POLICY "kpis_delete_admin" ON public.kpis_diarios
FOR DELETE TO authenticated
USING ((select public.app_current_role()) IN ('admin', 'owner'));

-- 3.17 cajas_cuentas
DROP POLICY IF EXISTS "cajas_cuentas_admin" ON public.cajas_cuentas;
DROP POLICY IF EXISTS "cajas_cuentas_supervisor_read" ON public.cajas_cuentas;
DROP POLICY IF EXISTS "cajas_cuentas_select" ON public.cajas_cuentas;
DROP POLICY IF EXISTS "cajas_cuentas_insert_admin" ON public.cajas_cuentas;
DROP POLICY IF EXISTS "cajas_cuentas_update_admin" ON public.cajas_cuentas;
DROP POLICY IF EXISTS "cajas_cuentas_delete_admin" ON public.cajas_cuentas;

CREATE POLICY "cajas_cuentas_select" ON public.cajas_cuentas
FOR SELECT TO authenticated
USING (
  (select public.app_current_role()) IN ('admin', 'owner')
  OR ((select public.app_current_role()) = 'supervisor' AND activo = true)
);

CREATE POLICY "cajas_cuentas_insert_admin" ON public.cajas_cuentas
FOR INSERT TO authenticated
WITH CHECK ((select public.app_current_role()) IN ('admin', 'owner'));

CREATE POLICY "cajas_cuentas_update_admin" ON public.cajas_cuentas
FOR UPDATE TO authenticated
USING ((select public.app_current_role()) IN ('admin', 'owner'))
WITH CHECK ((select public.app_current_role()) IN ('admin', 'owner'));

CREATE POLICY "cajas_cuentas_delete_admin" ON public.cajas_cuentas
FOR DELETE TO authenticated
USING ((select public.app_current_role()) IN ('admin', 'owner'));

-- 3.18 categorias_flujo
DROP POLICY IF EXISTS "categorias_flujo_admin" ON public.categorias_flujo;
DROP POLICY IF EXISTS "categorias_flujo_read" ON public.categorias_flujo;
DROP POLICY IF EXISTS "categorias_flujo_insert_admin" ON public.categorias_flujo;
DROP POLICY IF EXISTS "categorias_flujo_update_admin" ON public.categorias_flujo;
DROP POLICY IF EXISTS "categorias_flujo_delete_admin" ON public.categorias_flujo;

CREATE POLICY "categorias_flujo_read" ON public.categorias_flujo
FOR SELECT TO authenticated
USING (true);

CREATE POLICY "categorias_flujo_insert_admin" ON public.categorias_flujo
FOR INSERT TO authenticated
WITH CHECK ((select public.app_current_role()) IN ('admin', 'owner'));

CREATE POLICY "categorias_flujo_update_admin" ON public.categorias_flujo
FOR UPDATE TO authenticated
USING ((select public.app_current_role()) IN ('admin', 'owner'))
WITH CHECK ((select public.app_current_role()) IN ('admin', 'owner'));

CREATE POLICY "categorias_flujo_delete_admin" ON public.categorias_flujo
FOR DELETE TO authenticated
USING ((select public.app_current_role()) IN ('admin', 'owner'));

-- 3.19 flujo_caja_movimientos
DROP POLICY IF EXISTS "flujo_caja_admin" ON public.flujo_caja_movimientos;
DROP POLICY IF EXISTS "flujo_caja_supervisor_select" ON public.flujo_caja_movimientos;
DROP POLICY IF EXISTS "flujo_caja_supervisor_insert" ON public.flujo_caja_movimientos;
DROP POLICY IF EXISTS "flujo_caja_select" ON public.flujo_caja_movimientos;
DROP POLICY IF EXISTS "flujo_caja_insert" ON public.flujo_caja_movimientos;
DROP POLICY IF EXISTS "flujo_caja_update_admin" ON public.flujo_caja_movimientos;
DROP POLICY IF EXISTS "flujo_caja_delete_admin" ON public.flujo_caja_movimientos;

CREATE POLICY "flujo_caja_select" ON public.flujo_caja_movimientos
FOR SELECT TO authenticated
USING (
  (select public.app_current_role()) IN ('admin', 'owner')
  OR ((select public.app_current_role()) = 'supervisor' AND registrado_por = (select auth.uid()))
);

CREATE POLICY "flujo_caja_insert" ON public.flujo_caja_movimientos
FOR INSERT TO authenticated
WITH CHECK (
  (select public.app_current_role()) IN ('admin', 'owner')
  OR (
    (select public.app_current_role()) = 'supervisor'
    AND registrado_por = (select auth.uid())
    AND tipo = 'egreso'
    AND estado = 'pendiente_aprobacion'
  )
);

CREATE POLICY "flujo_caja_update_admin" ON public.flujo_caja_movimientos
FOR UPDATE TO authenticated
USING ((select public.app_current_role()) IN ('admin', 'owner'))
WITH CHECK ((select public.app_current_role()) IN ('admin', 'owner'));

CREATE POLICY "flujo_caja_delete_admin" ON public.flujo_caja_movimientos
FOR DELETE TO authenticated
USING ((select public.app_current_role()) IN ('admin', 'owner'));

-- 3.20 nominas_detalles
DROP POLICY IF EXISTS "nominas_detalles_admin" ON public.nominas_detalles;
DROP POLICY IF EXISTS "nominas_detalles_read_self" ON public.nominas_detalles;
DROP POLICY IF EXISTS "nominas_detalles_select" ON public.nominas_detalles;
DROP POLICY IF EXISTS "nominas_detalles_insert_admin" ON public.nominas_detalles;
DROP POLICY IF EXISTS "nominas_detalles_update_admin" ON public.nominas_detalles;
DROP POLICY IF EXISTS "nominas_detalles_delete_admin" ON public.nominas_detalles;

CREATE POLICY "nominas_detalles_select" ON public.nominas_detalles
FOR SELECT TO authenticated
USING (
  (select public.app_current_role()) IN ('admin', 'owner')
  OR colaborador_id = (select auth.uid())
);

CREATE POLICY "nominas_detalles_insert_admin" ON public.nominas_detalles
FOR INSERT TO authenticated
WITH CHECK ((select public.app_current_role()) IN ('admin', 'owner'));

CREATE POLICY "nominas_detalles_update_admin" ON public.nominas_detalles
FOR UPDATE TO authenticated
USING ((select public.app_current_role()) IN ('admin', 'owner'))
WITH CHECK ((select public.app_current_role()) IN ('admin', 'owner'));

CREATE POLICY "nominas_detalles_delete_admin" ON public.nominas_detalles
FOR DELETE TO authenticated
USING ((select public.app_current_role()) IN ('admin', 'owner'));

-- 3.21 nominas_adelantos
DROP POLICY IF EXISTS "nominas_adelantos_admin" ON public.nominas_adelantos;
DROP POLICY IF EXISTS "nominas_adelantos_read_self" ON public.nominas_adelantos;
DROP POLICY IF EXISTS "nominas_adelantos_insert_self" ON public.nominas_adelantos;
DROP POLICY IF EXISTS "nominas_adelantos_select" ON public.nominas_adelantos;
DROP POLICY IF EXISTS "nominas_adelantos_insert" ON public.nominas_adelantos;
DROP POLICY IF EXISTS "nominas_adelantos_update_admin" ON public.nominas_adelantos;
DROP POLICY IF EXISTS "nominas_adelantos_delete_admin" ON public.nominas_adelantos;

CREATE POLICY "nominas_adelantos_select" ON public.nominas_adelantos
FOR SELECT TO authenticated
USING (
  (select public.app_current_role()) IN ('admin', 'owner')
  OR colaborador_id = (select auth.uid())
);

CREATE POLICY "nominas_adelantos_insert" ON public.nominas_adelantos
FOR INSERT TO authenticated
WITH CHECK (
  (select public.app_current_role()) IN ('admin', 'owner')
  OR (colaborador_id = (select auth.uid()) AND estado = 'pendiente')
);

CREATE POLICY "nominas_adelantos_update_admin" ON public.nominas_adelantos
FOR UPDATE TO authenticated
USING ((select public.app_current_role()) IN ('admin', 'owner'))
WITH CHECK ((select public.app_current_role()) IN ('admin', 'owner'));

CREATE POLICY "nominas_adelantos_delete_admin" ON public.nominas_adelantos
FOR DELETE TO authenticated
USING ((select public.app_current_role()) IN ('admin', 'owner'));

-- 3.22 nominas_periodos, proveedores, cuentas_por_pagar, pagos_proveedores
DROP POLICY IF EXISTS "nominas_periodos_admin" ON public.nominas_periodos;
CREATE POLICY "nominas_periodos_admin" ON public.nominas_periodos
FOR ALL TO authenticated
USING ((select public.app_current_role()) IN ('admin', 'owner'))
WITH CHECK ((select public.app_current_role()) IN ('admin', 'owner'));

DROP POLICY IF EXISTS "proveedores_admin" ON public.proveedores;
CREATE POLICY "proveedores_admin" ON public.proveedores
FOR ALL TO authenticated
USING ((select public.app_current_role()) IN ('admin', 'owner'))
WITH CHECK ((select public.app_current_role()) IN ('admin', 'owner'));

DROP POLICY IF EXISTS "cuentas_por_pagar_admin" ON public.cuentas_por_pagar;
CREATE POLICY "cuentas_por_pagar_admin" ON public.cuentas_por_pagar
FOR ALL TO authenticated
USING ((select public.app_current_role()) IN ('admin', 'owner'))
WITH CHECK ((select public.app_current_role()) IN ('admin', 'owner'));

DROP POLICY IF EXISTS "pagos_proveedores_admin" ON public.pagos_proveedores;
CREATE POLICY "pagos_proveedores_admin" ON public.pagos_proveedores
FOR ALL TO authenticated
USING ((select public.app_current_role()) IN ('admin', 'owner'))
WITH CHECK ((select public.app_current_role()) IN ('admin', 'owner'));

-- 3.23 premios (scope to authenticated, remove overlapping FOR ALL)
DROP POLICY IF EXISTS "premios_read_policy" ON public.premios;
DROP POLICY IF EXISTS "premios_read_almacen" ON public.premios;
DROP POLICY IF EXISTS "premios_write_policy" ON public.premios;
DROP POLICY IF EXISTS "premios_insert_admin" ON public.premios;
DROP POLICY IF EXISTS "premios_update_admin" ON public.premios;
DROP POLICY IF EXISTS "premios_delete_admin" ON public.premios;

CREATE POLICY "premios_read_policy" ON public.premios
FOR SELECT TO authenticated
USING ((select public.app_current_role()) IN ('supervisor', 'almacen', 'admin', 'owner'));

CREATE POLICY "premios_insert_admin" ON public.premios
FOR INSERT TO authenticated
WITH CHECK ((select public.app_current_role()) IN ('admin', 'owner'));

CREATE POLICY "premios_update_admin" ON public.premios
FOR UPDATE TO authenticated
USING ((select public.app_current_role()) IN ('admin', 'owner'))
WITH CHECK ((select public.app_current_role()) IN ('admin', 'owner'));

CREATE POLICY "premios_delete_admin" ON public.premios
FOR DELETE TO authenticated
USING ((select public.app_current_role()) IN ('admin', 'owner'));

-- 3.24 premios_stock_movimientos (scope to authenticated, remove overlapping FOR ALL)
DROP POLICY IF EXISTS "premios_mov_read_policy" ON public.premios_stock_movimientos;
DROP POLICY IF EXISTS "premios_mov_write_policy" ON public.premios_stock_movimientos;
DROP POLICY IF EXISTS "premios_mov_insert_admin" ON public.premios_stock_movimientos;
DROP POLICY IF EXISTS "premios_mov_update_admin" ON public.premios_stock_movimientos;
DROP POLICY IF EXISTS "premios_mov_delete_admin" ON public.premios_stock_movimientos;

CREATE POLICY "premios_mov_read_policy" ON public.premios_stock_movimientos
FOR SELECT TO authenticated
USING ((select public.app_current_role()) IN ('supervisor', 'admin', 'owner'));

CREATE POLICY "premios_mov_insert_admin" ON public.premios_stock_movimientos
FOR INSERT TO authenticated
WITH CHECK ((select public.app_current_role()) IN ('admin', 'owner'));

CREATE POLICY "premios_mov_update_admin" ON public.premios_stock_movimientos
FOR UPDATE TO authenticated
USING ((select public.app_current_role()) IN ('admin', 'owner'))
WITH CHECK ((select public.app_current_role()) IN ('admin', 'owner'));

CREATE POLICY "premios_mov_delete_admin" ON public.premios_stock_movimientos
FOR DELETE TO authenticated
USING ((select public.app_current_role()) IN ('admin', 'owner'));

-- 3.25 canjes_premios (merge almacen read, scope to authenticated, initplan wrap)
DROP POLICY IF EXISTS "canjes_premios_read_policy" ON public.canjes_premios;
DROP POLICY IF EXISTS "canjes_premios_read_almacen" ON public.canjes_premios;
DROP POLICY IF EXISTS "canjes_premios_insert_policy" ON public.canjes_premios;
DROP POLICY IF EXISTS "canjes_premios_update_policy" ON public.canjes_premios;

CREATE POLICY "canjes_premios_read_policy" ON public.canjes_premios
FOR SELECT TO authenticated
USING (
  (select public.app_current_role()) IN ('supervisor', 'almacen', 'admin', 'owner')
  OR (
    (select public.app_current_role()) = 'promotor'
    AND EXISTS (
      SELECT 1 FROM public.pedidos p
      WHERE p.id = canjes_premios.pedido_id AND p.promotor_id = (select auth.uid())
    )
  )
  OR (
    (select public.app_current_role()) = 'cobrador'
    AND EXISTS (
      SELECT 1 FROM public.pedidos p
      WHERE p.id = canjes_premios.pedido_id AND p.cobrador_asignado_id = (select auth.uid())
    )
  )
);

CREATE POLICY "canjes_premios_insert_policy" ON public.canjes_premios
FOR INSERT TO authenticated
WITH CHECK ((select public.app_current_role()) IN ('supervisor', 'admin', 'owner'));

CREATE POLICY "canjes_premios_update_policy" ON public.canjes_premios
FOR UPDATE TO authenticated
USING ((select public.app_current_role()) IN ('admin', 'owner'))
WITH CHECK ((select public.app_current_role()) IN ('admin', 'owner'));

-- 3.26 arqueos_almacen (initplan wrap)
DROP POLICY IF EXISTS "arqueos_almacen_select_owner_almacen" ON public.arqueos_almacen;
DROP POLICY IF EXISTS "arqueos_almacen_insert_owner_almacen" ON public.arqueos_almacen;
DROP POLICY IF EXISTS "arqueos_almacen_update_owner_almacen" ON public.arqueos_almacen;
DROP POLICY IF EXISTS "arqueos_almacen_delete_owner" ON public.arqueos_almacen;

CREATE POLICY "arqueos_almacen_select_owner_almacen" ON public.arqueos_almacen
FOR SELECT TO authenticated
USING ((select public.app_current_role()) IN ('owner', 'almacen'));

CREATE POLICY "arqueos_almacen_insert_owner_almacen" ON public.arqueos_almacen
FOR INSERT TO authenticated
WITH CHECK ((select public.app_current_role()) IN ('owner', 'almacen'));

CREATE POLICY "arqueos_almacen_update_owner_almacen" ON public.arqueos_almacen
FOR UPDATE TO authenticated
USING ((select public.app_current_role()) IN ('owner', 'almacen'))
WITH CHECK ((select public.app_current_role()) IN ('owner', 'almacen'));

CREATE POLICY "arqueos_almacen_delete_owner" ON public.arqueos_almacen
FOR DELETE TO authenticated
USING ((select public.app_current_role()) = 'owner');

-- ============================================================================
-- 4. COVERING B-TREE INDEXES ON HIGH-TRAFFIC FOREIGN KEYS
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_pedidos_historial_pedido ON public.pedidos_historial(pedido_id);
CREATE INDEX IF NOT EXISTS idx_flujo_caja_cuenta ON public.flujo_caja_movimientos(caja_cuenta_id);
CREATE INDEX IF NOT EXISTS idx_flujo_caja_destino ON public.flujo_caja_movimientos(caja_destino_id) WHERE caja_destino_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_nominas_detalles_periodo ON public.nominas_detalles(nomina_periodo_id);
CREATE INDEX IF NOT EXISTS idx_nominas_detalles_colaborador ON public.nominas_detalles(colaborador_id);
CREATE INDEX IF NOT EXISTS idx_nominas_adelantos_colaborador ON public.nominas_adelantos(colaborador_id);
CREATE INDEX IF NOT EXISTS idx_devoluciones_cliente ON public.devoluciones(cliente_id);
CREATE INDEX IF NOT EXISTS idx_devoluciones_pedido ON public.devoluciones(pedido_id);
CREATE INDEX IF NOT EXISTS idx_stock_vehiculo_pedido ON public.stock_vehiculo(pedido_id) WHERE pedido_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_canjes_premios_premio ON public.canjes_premios(premio_id);
CREATE INDEX IF NOT EXISTS idx_zonas_municipio ON public.zonas(municipio_id);
CREATE INDEX IF NOT EXISTS idx_municipios_estado ON public.municipios(estado_id);
CREATE INDEX IF NOT EXISTS idx_visitas_cliente ON public.visitas_programadas(cliente_id);
CREATE INDEX IF NOT EXISTS idx_visitas_pedido ON public.visitas_programadas(pedido_id);
