-- Migration 0010: Store requested prize on eligible orders (ADR-44 extension)
-- Allows tracking which specific catalog prize (e.g. Juego de ollas, Plancha de cabello)
-- was requested for each order prior to vehicle loading and redemption.

ALTER TABLE public.pedidos
  ADD COLUMN IF NOT EXISTS premio_solicitado_id UUID,
  ADD COLUMN IF NOT EXISTS premio_solicitado_nombre TEXT;

CREATE INDEX IF NOT EXISTS idx_pedidos_premio_solicitado
  ON public.pedidos (premio_solicitado_id)
  WHERE premio_solicitado_id IS NOT NULL;
