-- Migration 0011: Prevent duplicate active customers with the same identity document
-- Normalizes whitespace and non-digit separators (e.g. 12.345.678 === 12345678).
-- Note: Any pre-existing duplicate active rows must be merged/soft-deleted before applying.

CREATE UNIQUE INDEX IF NOT EXISTS idx_clientes_unique_documento_activo
  ON public.clientes (cedula_tipo, regexp_replace(trim(cedula_numero), '\D', '', 'g'))
  WHERE deleted_at IS NULL AND length(regexp_replace(trim(cedula_numero), '\D', '', 'g')) > 0;
