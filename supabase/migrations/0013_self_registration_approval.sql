-- Migration 0013: Self-Registration with Administrative Approval & RLS Hardening
-- Adds registration approval status and audit columns to public.profiles,
-- replaces public.handle_new_auth_user() to create pending profiles on signup,
-- and hardens app_current_role() plus open authenticated RLS policies so
-- pending/rejected/inactive accounts cannot access any operational data.

-- 1. Extend public.profiles with approval workflow & audit columns
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS estado_registro TEXT NOT NULL DEFAULT 'aprobado'
    CHECK (estado_registro IN ('pendiente', 'aprobado', 'rechazado')),
  ADD COLUMN IF NOT EXISTS motivo_rechazo TEXT,
  ADD COLUMN IF NOT EXISTS revisado_por UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS revisado_en TIMESTAMPTZ;

-- 2. Replace handle_new_auth_user() in place to prevent duplicate triggers
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_email TEXT;
  v_name TEXT;
  v_phone TEXT;
BEGIN
  v_email := LOWER(TRIM(COALESCE(NEW.email, '')));
  v_name := LEFT(
    COALESCE(
      NULLIF(TRIM(NEW.raw_user_meta_data->>'name'), ''),
      NULLIF(TRIM(NEW.raw_user_meta_data->>'nombre'), ''),
      NULLIF(split_part(v_email, '@', 1), ''),
      'Usuario'
    ),
    150
  );
  v_phone := LEFT(
    COALESCE(
      NULLIF(TRIM(NEW.raw_user_meta_data->>'phone'), ''),
      NULLIF(TRIM(NEW.raw_user_meta_data->>'telefono'), ''),
      ''
    ),
    40
  );

  INSERT INTO public.profiles (
    id,
    email,
    name,
    phone,
    role,
    activo,
    estado_registro
  )
  VALUES (
    NEW.id,
    v_email,
    v_name,
    v_phone,
    'promotor',
    false,
    'pendiente'
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.handle_new_auth_user() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_auth_user();

-- 3. Harden app_current_role() to require active + approved profile
CREATE OR REPLACE FUNCTION public.app_current_role()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role::text
  FROM public.profiles
  WHERE id = (SELECT auth.uid())
    AND activo = true
    AND estado_registro = 'aprobado';
$$;

-- 4. Tighten authenticated SELECT/INSERT policies so unapproved users (app_current_role() IS NULL) are denied

-- 4.1 estados
DROP POLICY IF EXISTS "estados_read" ON public.estados;
CREATE POLICY "estados_read" ON public.estados
FOR SELECT TO authenticated
USING ((SELECT public.app_current_role()) IS NOT NULL);

-- 4.2 municipios
DROP POLICY IF EXISTS "municipios_read" ON public.municipios;
CREATE POLICY "municipios_read" ON public.municipios
FOR SELECT TO authenticated
USING ((SELECT public.app_current_role()) IS NOT NULL);

-- 4.3 zonas
DROP POLICY IF EXISTS "zonas_read" ON public.zonas;
CREATE POLICY "zonas_read" ON public.zonas
FOR SELECT TO authenticated
USING ((SELECT public.app_current_role()) IS NOT NULL);

-- 4.4 productos
DROP POLICY IF EXISTS "read_productos" ON public.productos;
CREATE POLICY "read_productos" ON public.productos
FOR SELECT TO authenticated
USING ((SELECT public.app_current_role()) IS NOT NULL);

-- 4.5 tasas_cambio
DROP POLICY IF EXISTS "read_tasas" ON public.tasas_cambio;
CREATE POLICY "read_tasas" ON public.tasas_cambio
FOR SELECT TO authenticated
USING ((SELECT public.app_current_role()) IS NOT NULL);

-- 4.6 categorias_flujo
DROP POLICY IF EXISTS "categorias_flujo_read" ON public.categorias_flujo;
CREATE POLICY "categorias_flujo_read" ON public.categorias_flujo
FOR SELECT TO authenticated
USING ((SELECT public.app_current_role()) IS NOT NULL);

-- 4.7 pedido_detalles
DROP POLICY IF EXISTS "read_pedido_detalles" ON public.pedido_detalles;
CREATE POLICY "read_pedido_detalles" ON public.pedido_detalles
FOR SELECT TO authenticated
USING (
  (SELECT public.app_current_role()) IS NOT NULL
  AND EXISTS (
    SELECT 1 FROM public.pedidos p WHERE p.id = pedido_detalles.pedido_id
  )
);

-- 4.8 recompensas
DROP POLICY IF EXISTS "recompensas_read_by_role" ON public.recompensas;
CREATE POLICY "recompensas_read_by_role" ON public.recompensas
FOR SELECT TO authenticated
USING (
  (SELECT public.app_current_role()) IN ('supervisor', 'admin', 'owner')
  OR (
    (SELECT public.app_current_role()) IS NOT NULL
    AND beneficiario_id = (SELECT auth.uid())
  )
);

-- 4.9 kpis_diarios
DROP POLICY IF EXISTS "kpis_read_by_role" ON public.kpis_diarios;
CREATE POLICY "kpis_read_by_role" ON public.kpis_diarios
FOR SELECT TO authenticated
USING (
  (SELECT public.app_current_role()) IN ('admin', 'owner')
  OR (
    (SELECT public.app_current_role()) IS NOT NULL
    AND user_id = (SELECT auth.uid())
  )
  OR (
    (SELECT public.app_current_role()) = 'supervisor'
    AND rol_origen IN ('supervisor', 'cobrador', 'promotor')
  )
);

-- 4.10 nominas_detalles
DROP POLICY IF EXISTS "nominas_detalles_select" ON public.nominas_detalles;
CREATE POLICY "nominas_detalles_select" ON public.nominas_detalles
FOR SELECT TO authenticated
USING (
  (SELECT public.app_current_role()) IN ('admin', 'owner')
  OR (
    (SELECT public.app_current_role()) IS NOT NULL
    AND colaborador_id = (SELECT auth.uid())
  )
);

-- 4.11 nominas_adelantos
DROP POLICY IF EXISTS "nominas_adelantos_select" ON public.nominas_adelantos;
CREATE POLICY "nominas_adelantos_select" ON public.nominas_adelantos
FOR SELECT TO authenticated
USING (
  (SELECT public.app_current_role()) IN ('admin', 'owner')
  OR (
    (SELECT public.app_current_role()) IS NOT NULL
    AND colaborador_id = (SELECT auth.uid())
  )
);

DROP POLICY IF EXISTS "nominas_adelantos_insert" ON public.nominas_adelantos;
CREATE POLICY "nominas_adelantos_insert" ON public.nominas_adelantos
FOR INSERT TO authenticated
WITH CHECK (
  (SELECT public.app_current_role()) IN ('admin', 'owner')
  OR (
    (SELECT public.app_current_role()) IS NOT NULL
    AND colaborador_id = (SELECT auth.uid())
    AND estado = 'pendiente'
  )
);
