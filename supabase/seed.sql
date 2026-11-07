-- ============================================================================
-- Briannoel ERP — seed.sql
-- Catálogos iniciales (Carabobo y Aragua, Configuración, Producto Único y Categorías)
-- ============================================================================

INSERT INTO estados (id, nombre) VALUES
  ('00000000-0000-4000-8000-000000000e01', 'Carabobo'),
  ('00000000-0000-4000-8000-000000000e02', 'Aragua')
ON CONFLICT (nombre) DO NOTHING;

INSERT INTO productos (id, codigo, sku, nombre, descripcion, precio_base_contado, precio_base_credito, activo)
VALUES (
  '00000000-0000-4000-8000-00000000prod1',
  'GD-90G',
  'GTO-90',
  'Galletas Trigo de Oro 90g',
  'Galletas dulces crujientes tradicionales de 90g.',
  1.75,
  2.00,
  true
)
ON CONFLICT (sku) DO NOTHING;

INSERT INTO configuracion (clave, valor, descripcion) VALUES
  ('precio_unitario_credito', '2.0'::jsonb, 'Precio unitario (USD) a crédito'),
  ('precio_unitario_contado', '1.75'::jsonb, 'Precio unitario (USD) a contado'),
  ('iva_pct', '16'::jsonb, 'IVA (%) incluido en el precio unitario'),
  ('recargo_mora_pct', '16'::jsonb, 'Recargo único por mora (%) sobre el total sin recargo'),
  ('dias_mora', '6'::jsonb, 'Días vencidos antes de aplicar el recargo único por mora (ADR-34)'),
  ('ventana_contado_dias', '3'::jsonb, 'Días para pagar contado antes de convertirse a crédito (ADR-30)'),
  ('limite_credito_unidades', '40'::jsonb, 'Unidades base para el límite de crédito inicial del cliente'),
  ('descuento_usd_pct', '10'::jsonb, 'Descuento % sugerido al pagar en USD efectivo'),
  ('plazo_credito_default', '15'::jsonb, 'Plazo de crédito por defecto en días'),
  ('umbral_cierre_manual_usd', '1.0'::jsonb, 'Umbral máximo en USD para condonación de saldo residual (ADR-38)')
ON CONFLICT (clave) DO NOTHING;
