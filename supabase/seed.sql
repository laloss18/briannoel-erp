-- ============================================================================
-- Briannoel ERP — seed.sql
-- Catálogos iniciales idempotentes (Carabobo y Aragua, Municipios, Zonas,
-- Producto Base, Configuración, Tasas de Cambio, Categorías y Cajas Iniciales)
-- Sin clientes, pedidos, cobros ni perfiles de demostración.
-- ============================================================================

-- 1. Estados operativos (Carabobo y Aragua)
INSERT INTO public.estados (id, nombre) VALUES
  ('00000000-0000-4000-8000-000000000e01', 'Carabobo'),
  ('00000000-0000-4000-8000-000000000e02', 'Aragua')
ON CONFLICT (nombre) DO NOTHING;

-- 2. Municipios base de Carabobo y Aragua
INSERT INTO public.municipios (id, estado_id, nombre)
SELECT v.id, e.id, v.nombre
FROM (VALUES
  ('00000000-0000-4000-8000-000000010001'::uuid, 'Carabobo', 'Valencia'),
  ('00000000-0000-4000-8000-000000010002'::uuid, 'Carabobo', 'Naguanagua'),
  ('00000000-0000-4000-8000-000000010003'::uuid, 'Carabobo', 'San Diego'),
  ('00000000-0000-4000-8000-000000010004'::uuid, 'Carabobo', 'Guacara'),
  ('00000000-0000-4000-8000-000000010005'::uuid, 'Carabobo', 'Los Guayos'),
  ('00000000-0000-4000-8000-000000010006'::uuid, 'Carabobo', 'Puerto Cabello'),
  ('00000000-0000-4000-8000-000000010007'::uuid, 'Carabobo', 'Libertador (Tocuyito)'),
  ('00000000-0000-4000-8000-000000010008'::uuid, 'Carabobo', 'San Joaquín'),
  ('00000000-0000-4000-8000-000000010009'::uuid, 'Carabobo', 'Diego Ibarra (Mariara)'),
  ('00000000-0000-4000-8000-00000001000a'::uuid, 'Carabobo', 'Carlos Arvelo (Güigüe)'),
  ('00000000-0000-4000-8000-00000001000b'::uuid, 'Carabobo', 'Juan José Mora (Morón)'),
  ('00000000-0000-4000-8000-00000001000c'::uuid, 'Carabobo', 'Bejuma'),
  ('00000000-0000-4000-8000-00000001000d'::uuid, 'Carabobo', 'Montalbán'),
  ('00000000-0000-4000-8000-00000001000e'::uuid, 'Carabobo', 'Miranda'),
  ('00000000-0000-4000-8000-000000020001'::uuid, 'Aragua', 'Girardot (Maracay)'),
  ('00000000-0000-4000-8000-000000020002'::uuid, 'Aragua', 'Santiago Mariño (Turmero)'),
  ('00000000-0000-4000-8000-000000020003'::uuid, 'Aragua', 'Sucre (Cagua)'),
  ('00000000-0000-4000-8000-000000020004'::uuid, 'Aragua', 'José Félix Ribas (La Victoria)'),
  ('00000000-0000-4000-8000-000000020005'::uuid, 'Aragua', 'Libertador (Palo Negro)'),
  ('00000000-0000-4000-8000-000000020006'::uuid, 'Aragua', 'Francisco Linares Alcántara (Santa Rita)'),
  ('00000000-0000-4000-8000-000000020007'::uuid, 'Aragua', 'Mario Briceño Iragorry (El Limón)'),
  ('00000000-0000-4000-8000-000000020008'::uuid, 'Aragua', 'José Ángel Lamas (Santa Cruz)'),
  ('00000000-0000-4000-8000-000000020009'::uuid, 'Aragua', 'Bolívar (San Mateo)'),
  ('00000000-0000-4000-8000-00000002000a'::uuid, 'Aragua', 'José Rafael Revenga (El Consejo)'),
  ('00000000-0000-4000-8000-00000002000b'::uuid, 'Aragua', 'Santos Michelena (Las Tejerías)'),
  ('00000000-0000-4000-8000-00000002000c'::uuid, 'Aragua', 'Zamora (Villa de Cura)')
) AS v(id, estado_nombre, nombre)
JOIN public.estados e ON e.nombre = v.estado_nombre
WHERE NOT EXISTS (
  SELECT 1 FROM public.municipios m
  WHERE m.estado_id = e.id AND m.nombre = v.nombre
)
ON CONFLICT (id) DO NOTHING;

-- 3. Zonas iniciales de Carabobo y Aragua
INSERT INTO public.zonas (id, municipio_id, nombre, descripcion)
SELECT v.id, m.id, v.nombre, v.descripcion
FROM (VALUES
  ('00000000-0000-4000-8000-000000030001'::uuid, 'Valencia', 'Valencia Centro', 'Casco central y comercial de Valencia'),
  ('00000000-0000-4000-8000-000000030002'::uuid, 'Valencia', 'Valencia Norte', 'Sector Los Nísperos y Cuatro Avenidas'),
  ('00000000-0000-4000-8000-000000030003'::uuid, 'Valencia', 'Prebo', 'Urbanización Prebo I y II'),
  ('00000000-0000-4000-8000-000000030004'::uuid, 'Valencia', 'La Candelaria', 'Sector sur comercial La Candelaria'),
  ('00000000-0000-4000-8000-000000030005'::uuid, 'Valencia', 'La Isabelica', 'Urbanización La Isabelica'),
  ('00000000-0000-4000-8000-000000030006'::uuid, 'Naguanagua', 'Naguanagua Centro', 'Zona comercial y casco de Naguanagua'),
  ('00000000-0000-4000-8000-000000030007'::uuid, 'San Diego', 'San Diego Pueblo', 'Casco tradicional y Av. Don Julio Centeno'),
  ('00000000-0000-4000-8000-000000030008'::uuid, 'Guacara', 'Guacara Centro', 'Plaza y corredor comercial de Guacara'),
  ('00000000-0000-4000-8000-000000030009'::uuid, 'Los Guayos', 'Los Guayos', 'Casco central y Paraparal'),
  ('00000000-0000-4000-8000-00000003000a'::uuid, 'Puerto Cabello', 'Puerto Cabello Centro', 'Zona comercial y puerto'),
  ('00000000-0000-4000-8000-00000003000b'::uuid, 'Libertador (Tocuyito)', 'Tocuyito Centro', 'Casco central de Tocuyito'),
  ('00000000-0000-4000-8000-00000003000c'::uuid, 'Girardot (Maracay)', 'Maracay Centro', 'Zona central y Av. Bolívar de Maracay'),
  ('00000000-0000-4000-8000-00000003000d'::uuid, 'Girardot (Maracay)', 'Las Delicias', 'Av. Las Delicias norte'),
  ('00000000-0000-4000-8000-00000003000e'::uuid, 'Girardot (Maracay)', 'San Jacinto', 'Urbanización y feria San Jacinto'),
  ('00000000-0000-4000-8000-00000003000f'::uuid, 'Girardot (Maracay)', 'Caña de Azúcar', 'Sector comercial Caña de Azúcar'),
  ('00000000-0000-4000-8000-000000030010'::uuid, 'Santiago Mariño (Turmero)', 'Turmero Centro', 'Casco central de Turmero'),
  ('00000000-0000-4000-8000-000000030011'::uuid, 'Sucre (Cagua)', 'Cagua Centro', 'Casco comercial de Cagua'),
  ('00000000-0000-4000-8000-000000030012'::uuid, 'José Félix Ribas (La Victoria)', 'La Victoria Centro', 'Casco colonial y centro de La Victoria'),
  ('00000000-0000-4000-8000-000000030013'::uuid, 'Libertador (Palo Negro)', 'Palo Negro Centro', 'Plaza Bolívar de Palo Negro'),
  ('00000000-0000-4000-8000-000000030014'::uuid, 'Francisco Linares Alcántara (Santa Rita)', 'Santa Rita', 'Corredor comercial Santa Rita'),
  ('00000000-0000-4000-8000-000000030015'::uuid, 'Mario Briceño Iragorry (El Limón)', 'El Limón', 'Av. Caracas y casco de El Limón')
) AS v(id, municipio_nombre, nombre, descripcion)
JOIN public.municipios m ON m.nombre = v.municipio_nombre
WHERE NOT EXISTS (
  SELECT 1 FROM public.zonas z
  WHERE z.municipio_id = m.id AND z.nombre = v.nombre
)
ON CONFLICT (id) DO NOTHING;

-- 4. Producto base
INSERT INTO public.productos (id, codigo, sku, nombre, descripcion, precio_base_contado, precio_base_credito, activo)
VALUES (
  '00000000-0000-4000-8000-000000000001',
  'GD-90G',
  'GTO-90',
  'Galletas Trigo de Oro 90g',
  'Galletas dulces crujientes tradicionales de 90g.',
  1.75,
  2.00,
  true
)
ON CONFLICT (sku) DO NOTHING;

-- 5. Configuración global del sistema
INSERT INTO public.configuracion (clave, valor, descripcion) VALUES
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

-- 6. Tasas de cambio iniciales (solo si la tabla está vacía por moneda)
INSERT INTO public.tasas_cambio (fecha, moneda_origen, moneda_destino, tasa, fuente)
SELECT CURRENT_DATE, 'USD', 'VES', 52.00, 'BCV'
WHERE NOT EXISTS (
  SELECT 1 FROM public.tasas_cambio WHERE moneda_origen = 'USD' AND moneda_destino = 'VES'
);

INSERT INTO public.tasas_cambio (fecha, moneda_origen, moneda_destino, tasa, fuente)
SELECT CURRENT_DATE, 'EUR', 'VES', 56.00, 'BCV'
WHERE NOT EXISTS (
  SELECT 1 FROM public.tasas_cambio WHERE moneda_origen = 'EUR' AND moneda_destino = 'VES'
);

-- 7. Categorías de sistema para Flujo de Efectivo (ADR-42)
INSERT INTO public.categorias_flujo (codigo, nombre, tipo, es_sistema, activo, icono) VALUES
  ('cobro_pedido', 'Cobro de Pedido', 'ingreso', true, true, 'receipt'),
  ('venta_contado', 'Venta de Contado', 'ingreso', true, true, 'wallet'),
  ('combustible', 'Combustible', 'egreso', true, true, 'fuel'),
  ('viaticos', 'Viáticos / Alimentación', 'egreso', true, true, 'utensils'),
  ('mantenimiento', 'Mantenimiento Vehicular', 'egreso', true, true, 'wrench'),
  ('nomina', 'Pago de Nómina', 'egreso', true, true, 'users'),
  ('flete', 'Flete / Transporte', 'egreso', true, true, 'truck'),
  ('reembolso_cliente', 'Reembolso a Cliente', 'egreso', true, true, 'undo'),
  ('reembolso_proveedor', 'Reembolso de Proveedor', 'ingreso', true, true, 'rotate-ccw'),
  ('reembolso_gasto', 'Reintegro de Egreso', 'ingreso', true, true, 'arrow-down-left'),
  ('pago_proveedor', 'Pago de Deuda', 'egreso', true, true, 'building'),
  ('saldo_inicial', 'Saldo Inicial de Cuenta', 'ingreso', true, true, 'coins'),
  ('ajuste', 'Ajuste / Transferencia', 'ambos', true, true, 'sliders'),
  ('otro', 'Otro Movimiento', 'ambos', true, true, 'more-horizontal')
ON CONFLICT (codigo) DO NOTHING;

-- 8. Cajas / cuentas iniciales vacías (ADR-42)
INSERT INTO public.cajas_cuentas (id, nombre, tipo, moneda, saldo_actual_usd, saldo_actual_ves, activo, es_predeterminada)
SELECT v.id, v.nombre, v.tipo::public.tipo_caja_cuenta, v.moneda::public.moneda_code, 0.00, 0.00, true, v.es_predeterminada
FROM (VALUES
  ('00000000-0000-4000-8000-000000040001'::uuid, 'Caja Principal USD', 'efectivo_usd', 'USD', true),
  ('00000000-0000-4000-8000-000000040002'::uuid, 'Caja Chica VES', 'efectivo_ves', 'VES', false),
  ('00000000-0000-4000-8000-000000040003'::uuid, 'Banco Nacional VES', 'banco_ves', 'VES', false),
  ('00000000-0000-4000-8000-000000040004'::uuid, 'Cuenta ZELLE USD', 'cuenta_usd', 'USD', false)
) AS v(id, nombre, tipo, moneda, es_predeterminada)
WHERE NOT EXISTS (
  SELECT 1 FROM public.cajas_cuentas c WHERE c.nombre = v.nombre AND c.deleted_at IS NULL
)
ON CONFLICT (id) DO NOTHING;
