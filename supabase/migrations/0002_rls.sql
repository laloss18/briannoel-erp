-- ============================================================================
-- Briannoel ERP — 0002_rls.sql
-- Políticas de Seguridad Row Level Security (RLS) para las 25 tablas
-- ============================================================================

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE estados ENABLE ROW LEVEL SECURITY;
ALTER TABLE municipios ENABLE ROW LEVEL SECURITY;
ALTER TABLE zonas ENABLE ROW LEVEL SECURITY;
ALTER TABLE clientes ENABLE ROW LEVEL SECURITY;
ALTER TABLE productos ENABLE ROW LEVEL SECURITY;
ALTER TABLE pedidos ENABLE ROW LEVEL SECURITY;
ALTER TABLE pedido_detalles ENABLE ROW LEVEL SECURITY;
ALTER TABLE pedidos_historial ENABLE ROW LEVEL SECURITY;
ALTER TABLE cobros ENABLE ROW LEVEL SECURITY;
ALTER TABLE visitas_programadas ENABLE ROW LEVEL SECURITY;
ALTER TABLE recompensas ENABLE ROW LEVEL SECURITY;
ALTER TABLE kpis_diarios ENABLE ROW LEVEL SECURITY;
ALTER TABLE stock_vehiculo ENABLE ROW LEVEL SECURITY;
ALTER TABLE devoluciones ENABLE ROW LEVEL SECURITY;
ALTER TABLE tasas_cambio ENABLE ROW LEVEL SECURITY;
ALTER TABLE configuracion ENABLE ROW LEVEL SECURITY;
ALTER TABLE cajas_cuentas ENABLE ROW LEVEL SECURITY;
ALTER TABLE categorias_flujo ENABLE ROW LEVEL SECURITY;
ALTER TABLE proveedores ENABLE ROW LEVEL SECURITY;
ALTER TABLE cuentas_por_pagar ENABLE ROW LEVEL SECURITY;
ALTER TABLE pagos_proveedores ENABLE ROW LEVEL SECURITY;
ALTER TABLE flujo_caja_movimientos ENABLE ROW LEVEL SECURITY;
ALTER TABLE nominas_periodos ENABLE ROW LEVEL SECURITY;
ALTER TABLE nominas_detalles ENABLE ROW LEVEL SECURITY;
ALTER TABLE nominas_adelantos ENABLE ROW LEVEL SECURITY;

-- Helpers
CREATE OR REPLACE FUNCTION public.app_current_role()
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER AS $$
  SELECT role::text FROM public.profiles WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.is_my_client(p_cliente uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.pedidos p
    WHERE p.cliente_id = p_cliente
      AND p.cobrador_asignado_id = auth.uid()
      AND p.deuda_estado = 'vencido'
      AND p.deleted_at IS NULL
  );
$$;

-- profiles
CREATE POLICY "profiles_read_self" ON profiles
FOR SELECT TO authenticated
USING (id = auth.uid() OR app_current_role() IN ('admin', 'owner', 'supervisor'));

CREATE POLICY "admins_manage_profiles" ON profiles
FOR ALL TO authenticated
USING (app_current_role() IN ('admin', 'owner'))
WITH CHECK (app_current_role() IN ('admin', 'owner'));

-- estados & municipios
CREATE POLICY "estados_read" ON estados FOR SELECT TO authenticated USING (true);
CREATE POLICY "estados_admin" ON estados FOR ALL TO authenticated
USING (app_current_role() IN ('admin', 'owner'))
WITH CHECK (app_current_role() IN ('admin', 'owner'));

CREATE POLICY "municipios_read" ON municipios FOR SELECT TO authenticated USING (true);
CREATE POLICY "municipios_admin" ON municipios FOR ALL TO authenticated
USING (app_current_role() IN ('admin', 'owner'))
WITH CHECK (app_current_role() IN ('admin', 'owner'));

-- zonas
CREATE POLICY "zonas_read" ON zonas FOR SELECT TO authenticated USING (true);
CREATE POLICY "staff_manage_zonas" ON zonas FOR ALL TO authenticated
USING (app_current_role() IN ('supervisor', 'admin', 'owner'))
WITH CHECK (app_current_role() IN ('supervisor', 'admin', 'owner'));

-- clientes
CREATE POLICY "clientes_read_by_role" ON clientes
FOR SELECT TO authenticated
USING (
  app_current_role() IN ('supervisor', 'admin', 'owner')
  OR (app_current_role() = 'promotor' AND user_id = auth.uid())
  OR (app_current_role() = 'cobrador' AND is_my_client(id))
);

CREATE POLICY "clientes_insert_by_role" ON clientes
FOR INSERT TO authenticated
WITH CHECK (
  app_current_role() IN ('supervisor', 'admin', 'owner')
  OR (app_current_role() = 'promotor' AND user_id = auth.uid())
);

CREATE POLICY "clientes_update_by_role" ON clientes
FOR UPDATE TO authenticated
USING (
  app_current_role() IN ('supervisor', 'admin', 'owner')
  OR (app_current_role() = 'promotor' AND user_id = auth.uid())
)
WITH CHECK (
  app_current_role() IN ('supervisor', 'admin', 'owner')
  OR (app_current_role() = 'promotor' AND user_id = auth.uid())
);

CREATE POLICY "clientes_delete_admin" ON clientes
FOR DELETE TO authenticated
USING (app_current_role() IN ('admin', 'owner'));

-- pedidos
CREATE POLICY "pedidos_read_by_role" ON pedidos
FOR SELECT TO authenticated
USING (
  app_current_role() IN ('supervisor', 'admin', 'owner')
  OR (app_current_role() = 'promotor' AND promotor_id = auth.uid())
  OR (app_current_role() = 'cobrador' AND cobrador_asignado_id = auth.uid() AND deuda_estado = 'vencido')
);

CREATE POLICY "pedidos_insert_by_role" ON pedidos
FOR INSERT TO authenticated
WITH CHECK (
  app_current_role() IN ('supervisor', 'cobrador', 'admin', 'owner')
  OR (app_current_role() = 'promotor' AND promotor_id = auth.uid())
);

CREATE POLICY "pedidos_update_by_role" ON pedidos
FOR UPDATE TO authenticated
USING (
  app_current_role() IN ('supervisor', 'cobrador', 'admin', 'owner')
  OR (app_current_role() = 'promotor' AND promotor_id = auth.uid())
)
WITH CHECK (
  app_current_role() IN ('supervisor', 'cobrador', 'admin', 'owner')
  OR (app_current_role() = 'promotor' AND promotor_id = auth.uid())
);

CREATE POLICY "pedidos_delete_admin" ON pedidos
FOR DELETE TO authenticated
USING (app_current_role() IN ('admin', 'owner'));

-- pedidos_historial
CREATE POLICY "historial_read_by_role" ON pedidos_historial
FOR SELECT TO authenticated
USING (
  app_current_role() IN ('supervisor', 'admin', 'owner')
  OR EXISTS (
    SELECT 1 FROM pedidos p
    WHERE p.id = pedidos_historial.pedido_id
      AND (p.promotor_id = auth.uid() OR is_my_client(p.cliente_id))
  )
);

CREATE POLICY "historial_insert_staff" ON pedidos_historial
FOR INSERT TO authenticated
WITH CHECK (app_current_role() IN ('supervisor', 'cobrador', 'admin', 'owner'));

-- cobros
CREATE POLICY "cobros_read_by_role" ON cobros
FOR SELECT TO authenticated
USING (
  app_current_role() IN ('supervisor', 'admin', 'owner')
  OR (app_current_role() = 'cobrador' AND is_my_client(cliente_id))
);

CREATE POLICY "cobros_insert_by_role" ON cobros
FOR INSERT TO authenticated
WITH CHECK (
  app_current_role() IN ('supervisor', 'admin', 'owner')
  OR (app_current_role() = 'cobrador' AND is_my_client(cliente_id))
);

CREATE POLICY "cobros_update_owner_admin" ON cobros
FOR UPDATE TO authenticated
USING (app_current_role() IN ('owner', 'admin'))
WITH CHECK (app_current_role() IN ('owner', 'admin'));

-- visitas_programadas
CREATE POLICY "visitas_read_by_role" ON visitas_programadas
FOR SELECT TO authenticated
USING (
  app_current_role() IN ('supervisor', 'admin', 'owner')
  OR (app_current_role() = 'cobrador' AND is_my_client(cliente_id))
);

CREATE POLICY "staff_manage_visitas" ON visitas_programadas
FOR ALL TO authenticated
USING (app_current_role() IN ('supervisor', 'cobrador', 'admin', 'owner'))
WITH CHECK (app_current_role() IN ('supervisor', 'cobrador', 'admin', 'owner'));

-- recompensas
CREATE POLICY "recompensas_read_by_role" ON recompensas
FOR SELECT TO authenticated
USING (
  app_current_role() IN ('supervisor', 'admin', 'owner')
  OR beneficiario_id = auth.uid()
);

CREATE POLICY "admin_manage_recompensas" ON recompensas
FOR ALL TO authenticated
USING (app_current_role() IN ('admin', 'owner'))
WITH CHECK (app_current_role() IN ('admin', 'owner'));

-- kpis_diarios
CREATE POLICY "kpis_read_by_role" ON kpis_diarios
FOR SELECT TO authenticated
USING (
  app_current_role() IN ('admin', 'owner')
  OR user_id = auth.uid()
  OR (app_current_role() = 'supervisor' AND rol_origen IN ('supervisor', 'cobrador', 'promotor'))
);

CREATE POLICY "admin_manage_kpis" ON kpis_diarios
FOR ALL TO authenticated
USING (app_current_role() IN ('admin', 'owner'))
WITH CHECK (app_current_role() IN ('admin', 'owner'));

-- stock_vehiculo
CREATE POLICY "stock_by_role" ON stock_vehiculo
FOR ALL TO authenticated
USING (
  app_current_role() IN ('admin', 'owner')
  OR (app_current_role() = 'supervisor' AND supervisor_id = auth.uid())
  OR app_current_role() = 'cobrador'
)
WITH CHECK (
  app_current_role() IN ('admin', 'owner')
  OR (app_current_role() = 'supervisor' AND supervisor_id = auth.uid())
);

-- devoluciones
CREATE POLICY "staff_manage_devoluciones" ON devoluciones
FOR ALL TO authenticated
USING (
  app_current_role() IN ('supervisor', 'admin', 'owner')
  OR (app_current_role() = 'cobrador' AND is_my_client(cliente_id))
)
WITH CHECK (
  app_current_role() IN ('supervisor', 'admin', 'owner')
  OR (app_current_role() = 'cobrador' AND is_my_client(cliente_id))
);

-- tasas_cambio & configuracion
CREATE POLICY "read_tasas" ON tasas_cambio FOR SELECT TO authenticated USING (true);
CREATE POLICY "admin_write_tasas" ON tasas_cambio FOR ALL TO authenticated
USING (app_current_role() IN ('admin', 'owner'))
WITH CHECK (app_current_role() IN ('admin', 'owner'));

CREATE POLICY "read_config" ON configuracion
FOR SELECT TO authenticated
USING (app_current_role() IN ('supervisor', 'cobrador', 'admin', 'owner'));

CREATE POLICY "admin_write_config" ON configuracion
FOR ALL TO authenticated
USING (app_current_role() IN ('admin', 'owner'))
WITH CHECK (app_current_role() IN ('admin', 'owner'));

-- productos & pedido_detalles
CREATE POLICY "read_productos" ON productos FOR SELECT TO authenticated USING (true);
CREATE POLICY "admin_manage_productos" ON productos FOR ALL TO authenticated
USING (app_current_role() IN ('admin', 'owner'))
WITH CHECK (app_current_role() IN ('admin', 'owner'));

CREATE POLICY "read_pedido_detalles" ON pedido_detalles FOR SELECT TO authenticated USING (true);
CREATE POLICY "write_pedido_detalles" ON pedido_detalles FOR ALL TO authenticated
USING (app_current_role() IN ('promotor', 'supervisor', 'admin', 'owner'))
WITH CHECK (app_current_role() IN ('promotor', 'supervisor', 'admin', 'owner'));

-- Tesorería y Cuentas por Pagar (ADR-42)
CREATE POLICY "cajas_cuentas_admin" ON cajas_cuentas FOR ALL TO authenticated
USING (app_current_role() IN ('admin', 'owner'))
WITH CHECK (app_current_role() IN ('admin', 'owner'));

CREATE POLICY "cajas_cuentas_supervisor_read" ON cajas_cuentas FOR SELECT TO authenticated
USING (app_current_role() = 'supervisor' AND activo = true);

CREATE POLICY "categorias_flujo_read" ON categorias_flujo FOR SELECT TO authenticated USING (true);
CREATE POLICY "categorias_flujo_admin" ON categorias_flujo FOR ALL TO authenticated
USING (app_current_role() IN ('admin', 'owner'))
WITH CHECK (app_current_role() IN ('admin', 'owner'));

CREATE POLICY "proveedores_admin" ON proveedores FOR ALL TO authenticated
USING (app_current_role() IN ('admin', 'owner'))
WITH CHECK (app_current_role() IN ('admin', 'owner'));

CREATE POLICY "cuentas_por_pagar_admin" ON cuentas_por_pagar FOR ALL TO authenticated
USING (app_current_role() IN ('admin', 'owner'))
WITH CHECK (app_current_role() IN ('admin', 'owner'));

CREATE POLICY "pagos_proveedores_admin" ON pagos_proveedores FOR ALL TO authenticated
USING (app_current_role() IN ('admin', 'owner'))
WITH CHECK (app_current_role() IN ('admin', 'owner'));

CREATE POLICY "flujo_caja_admin" ON flujo_caja_movimientos FOR ALL TO authenticated
USING (app_current_role() IN ('admin', 'owner'))
WITH CHECK (app_current_role() IN ('admin', 'owner'));

CREATE POLICY "flujo_caja_supervisor_insert" ON flujo_caja_movimientos
FOR INSERT TO authenticated
WITH CHECK (
  app_current_role() = 'supervisor'
  AND registrado_por = auth.uid()
  AND tipo = 'egreso'
  AND estado = 'pendiente_aprobacion'
);

CREATE POLICY "flujo_caja_supervisor_select" ON flujo_caja_movimientos
FOR SELECT TO authenticated
USING (
  app_current_role() = 'supervisor'
  AND registrado_por = auth.uid()
);

-- Nóminas Híbridas (ADR-43)
CREATE POLICY "nominas_periodos_admin" ON nominas_periodos FOR ALL TO authenticated
USING (app_current_role() IN ('admin', 'owner'))
WITH CHECK (app_current_role() IN ('admin', 'owner'));

CREATE POLICY "nominas_detalles_admin" ON nominas_detalles FOR ALL TO authenticated
USING (app_current_role() IN ('admin', 'owner'))
WITH CHECK (app_current_role() IN ('admin', 'owner'));

CREATE POLICY "nominas_detalles_read_self" ON nominas_detalles FOR SELECT TO authenticated
USING (colaborador_id = auth.uid());

CREATE POLICY "nominas_adelantos_admin" ON nominas_adelantos FOR ALL TO authenticated
USING (app_current_role() IN ('admin', 'owner'))
WITH CHECK (app_current_role() IN ('admin', 'owner'));

CREATE POLICY "nominas_adelantos_read_self" ON nominas_adelantos FOR SELECT TO authenticated
USING (colaborador_id = auth.uid());

CREATE POLICY "nominas_adelantos_insert_self" ON nominas_adelantos FOR INSERT TO authenticated
WITH CHECK (colaborador_id = auth.uid() AND estado = 'pendiente');
