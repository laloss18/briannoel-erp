-- Migration 0009: Support up to 4 decimal places for product and order unit prices
-- Allows fractional unit pricing (e.g. $1.4285 * 42 = $60.00) without truncation.

ALTER TABLE public.productos
  ALTER COLUMN precio_base_contado TYPE NUMERIC(14,4),
  ALTER COLUMN precio_base_credito TYPE NUMERIC(14,4);

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'productos'
      AND column_name = 'precio_base_credito_premio'
  ) THEN
    ALTER TABLE public.productos
      ALTER COLUMN precio_base_credito_premio TYPE NUMERIC(14,4);
  ELSE
    ALTER TABLE public.productos
      ADD COLUMN precio_base_credito_premio NUMERIC(14,4) NOT NULL DEFAULT 2.0000;
  END IF;
END $$;

ALTER TABLE public.pedidos
  ALTER COLUMN precio_unitario_usd TYPE NUMERIC(14,4);

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'pedido_detalles'
      AND column_name = 'precio_unitario_usd'
  ) THEN
    ALTER TABLE public.pedido_detalles
      ALTER COLUMN precio_unitario_usd TYPE NUMERIC(14,4);
  END IF;

  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'pedido_items'
      AND column_name = 'precio_unitario_usd'
  ) THEN
    ALTER TABLE public.pedido_items
      ALTER COLUMN precio_unitario_usd TYPE NUMERIC(14,4);
  END IF;
END $$;
