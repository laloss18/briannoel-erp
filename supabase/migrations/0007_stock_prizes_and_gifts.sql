-- ============================================================================
-- Migration 0007: Vehicle Prize Movements & Gifted/Complimentary Units
-- ============================================================================

-- 1. Extend stock_vehiculo to support vehicle prize loads/unloads and gifted units ('regalo')
ALTER TABLE stock_vehiculo
  ADD COLUMN IF NOT EXISTS premio_id UUID REFERENCES premios(id),
  ADD COLUMN IF NOT EXISTS destinatario_tipo TEXT CHECK (
    destinatario_tipo IS NULL OR destinatario_tipo IN ('cliente', 'funcionario_publico', 'promotor', 'otro')
  );

-- Update tipo_movimiento_stock enum to allow 'regalo'
ALTER TYPE public.tipo_movimiento_stock ADD VALUE IF NOT EXISTS 'regalo';

CREATE INDEX IF NOT EXISTS idx_stock_vehiculo_premio
  ON stock_vehiculo (supervisor_id, premio_id)
  WHERE premio_id IS NOT NULL AND deleted_at IS NULL;

-- 2. Track gifted/complimentary units in warehouse audits
ALTER TABLE arqueos_almacen
  ADD COLUMN IF NOT EXISTS regalos_sistema INTEGER NOT NULL DEFAULT 0;
