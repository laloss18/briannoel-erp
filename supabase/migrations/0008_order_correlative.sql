-- ============================================================================
-- Migration 0008: Numeric Correlative Order Number (numero_pedido)
-- ============================================================================

CREATE SEQUENCE IF NOT EXISTS pedidos_numero_pedido_seq START WITH 1 INCREMENT BY 1;

ALTER TABLE pedidos
  ADD COLUMN IF NOT EXISTS numero_pedido BIGINT;

-- Backfill existing orders in chronological order
WITH ordered AS (
  SELECT id, ROW_NUMBER() OVER (ORDER BY created_at ASC, id ASC) AS seq
  FROM pedidos
  WHERE numero_pedido IS NULL
)
UPDATE pedidos p
SET numero_pedido = ordered.seq + COALESCE((SELECT MAX(numero_pedido) FROM pedidos), 0)
FROM ordered
WHERE p.id = ordered.id;

-- Advance sequence past current max
SELECT setval(
  'pedidos_numero_pedido_seq',
  GREATEST(COALESCE((SELECT MAX(numero_pedido) FROM pedidos), 0), 1),
  COALESCE((SELECT MAX(numero_pedido) FROM pedidos), 0) > 0
);

ALTER TABLE pedidos
  ALTER COLUMN numero_pedido SET DEFAULT nextval('pedidos_numero_pedido_seq');

CREATE UNIQUE INDEX IF NOT EXISTS idx_pedidos_numero_pedido_unique
  ON pedidos (numero_pedido)
  WHERE numero_pedido IS NOT NULL;
