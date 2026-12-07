-- ============================================================================
-- Migration 0006: Warehouse Role ('almacen') & Vehicle Stock Reconciliation
-- ============================================================================

-- 1. Add dedicated warehouse role to user_role enum
ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'almacen';

-- 2. Create warehouse audits table (arqueos_almacen)
CREATE TABLE IF NOT EXISTS arqueos_almacen (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  supervisor_id UUID NOT NULL REFERENCES profiles(id),
  fecha_inicio DATE NOT NULL,
  fecha_fin DATE NOT NULL,
  referencia_externa TEXT,
  stock_inicial_sistema INTEGER NOT NULL DEFAULT 0,
  cargas_sistema INTEGER NOT NULL DEFAULT 0,
  entregas_sistema INTEGER NOT NULL DEFAULT 0,
  devoluciones_sistema INTEGER NOT NULL DEFAULT 0,
  transferencias_neto_sistema INTEGER NOT NULL DEFAULT 0,
  descargas_sistema INTEGER NOT NULL DEFAULT 0,
  ajustes_neto_sistema INTEGER NOT NULL DEFAULT 0,
  stock_teorico_final INTEGER NOT NULL DEFAULT 0,
  unidades_despachadas_almacen INTEGER NOT NULL DEFAULT 0,
  unidades_fisicas_cierre INTEGER NOT NULL DEFAULT 0,
  unidades_deterioradas INTEGER NOT NULL DEFAULT 0 CHECK (unidades_deterioradas >= 0),
  diferencia_carga INTEGER NOT NULL DEFAULT 0,
  diferencia_cierre INTEGER NOT NULL DEFAULT 0,
  premios_detalle JSONB NOT NULL DEFAULT '[]'::jsonb,
  estado TEXT NOT NULL CHECK (estado IN ('cuadrado', 'con_diferencia')),
  motivo_diferencia TEXT NOT NULL CHECK (
    motivo_diferencia IN ('cuadrado', 'deterioro', 'error_registro', 'faltante_perdida', 'sobrante', 'otro')
  ),
  notas TEXT,
  registrado_por UUID NOT NULL REFERENCES profiles(id),
  version INTEGER NOT NULL DEFAULT 1,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT arqueos_almacen_rango_valido CHECK (fecha_fin >= fecha_inicio)
);

CREATE INDEX IF NOT EXISTS idx_arqueos_almacen_supervisor_fechas
  ON arqueos_almacen (supervisor_id, fecha_inicio DESC, fecha_fin DESC)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_arqueos_almacen_created_at
  ON arqueos_almacen (created_at DESC)
  WHERE deleted_at IS NULL;

-- 3. Enable RLS and strict policies (strictly 'owner' and 'almacen')
ALTER TABLE arqueos_almacen ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "arqueos_almacen_select_owner_almacen" ON arqueos_almacen;
CREATE POLICY "arqueos_almacen_select_owner_almacen" ON arqueos_almacen
  FOR SELECT TO authenticated
  USING (app_current_role() IN ('owner', 'almacen'));

DROP POLICY IF EXISTS "arqueos_almacen_insert_owner_almacen" ON arqueos_almacen;
CREATE POLICY "arqueos_almacen_insert_owner_almacen" ON arqueos_almacen
  FOR INSERT TO authenticated
  WITH CHECK (app_current_role() IN ('owner', 'almacen'));

DROP POLICY IF EXISTS "arqueos_almacen_update_owner_almacen" ON arqueos_almacen;
CREATE POLICY "arqueos_almacen_update_owner_almacen" ON arqueos_almacen
  FOR UPDATE TO authenticated
  USING (app_current_role() IN ('owner', 'almacen'))
  WITH CHECK (app_current_role() IN ('owner', 'almacen'));

DROP POLICY IF EXISTS "arqueos_almacen_delete_owner" ON arqueos_almacen;
CREATE POLICY "arqueos_almacen_delete_owner" ON arqueos_almacen
  FOR DELETE TO authenticated
  USING (app_current_role() = 'owner');

-- 4. Grant 'almacen' read access to vehicle stock, prizes, and redemptions for reconciliation
DROP POLICY IF EXISTS "stock_vehiculo_read_almacen" ON stock_vehiculo;
CREATE POLICY "stock_vehiculo_read_almacen" ON stock_vehiculo
  FOR SELECT TO authenticated
  USING (app_current_role() = 'almacen');

DROP POLICY IF EXISTS "premios_read_almacen" ON premios;
CREATE POLICY "premios_read_almacen" ON premios
  FOR SELECT TO authenticated
  USING (app_current_role() = 'almacen');

DROP POLICY IF EXISTS "canjes_premios_read_almacen" ON canjes_premios;
CREATE POLICY "canjes_premios_read_almacen" ON canjes_premios
  FOR SELECT TO authenticated
  USING (app_current_role() = 'almacen');
