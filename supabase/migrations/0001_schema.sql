-- ============================================================================
-- Briannoel ERP — 0001_schema.sql
-- Esquema completo PostgreSQL (21 tablas principales + 4 tablas Tesorería/CxP)
-- Alineado con types/index.ts, PRD.md v2.1, ADR-01..ADR-43 y Backend_Schema.md
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. ENUMs de Dominio
DO $$ BEGIN
  CREATE TYPE user_role AS ENUM ('promotor', 'supervisor', 'cobrador', 'admin', 'owner');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE cedula_tipo AS ENUM ('V', 'E', 'J', 'P');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE ubicacion_fuente AS ENUM ('gps', 'manual');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE tipo_venta AS ENUM ('credito', 'contado');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ADR-38: 5 estados racionales de pedido
DO $$ BEGIN
  CREATE TYPE estado_pedido AS ENUM ('captado', 'evaluado', 'entregado', 'cerrado', 'cancelado');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE deuda_estado AS ENUM ('pendiente', 'pagando', 'vencido', 'pagado');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE moneda_code AS ENUM ('USD', 'EUR', 'VES');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE estado_visita AS ENUM ('programada', 'completada', 'cancelada');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE tipo_recompensa AS ENUM ('unidades_vendidas', 'asistencia', 'pedidos_viejos', 'volumen_cobrado');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE tipo_kpi AS ENUM ('ventas', 'cobranza', 'clientes_nuevos', 'asistencia', 'cartera_vencida', 'devoluciones', 'eficiencia_ruta', 'bpp');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE tipo_movimiento_stock AS ENUM ('carga', 'entrega', 'devolucion', 'ajuste', 'descarga', 'transferencia');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE motivo_devolucion AS ENUM ('dano', 'rechazo', 'cambio', 'otro');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE tipo_caja_cuenta AS ENUM ('efectivo_usd', 'efectivo_ves', 'banco_ves', 'cuenta_usd', 'efectivo_eur', 'cuenta_eur');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE tipo_movimiento_caja AS ENUM ('ingreso', 'egreso', 'transferencia');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE estado_movimiento_caja AS ENUM ('pendiente_aprobacion', 'aprobado', 'rechazado');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE tipo_periodo_nomina AS ENUM ('semanal', 'quincenal', 'mensual');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE estado_periodo_nomina AS ENUM ('borrador', 'aprobada', 'pagada', 'anulada');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE estado_detalle_nomina AS ENUM ('pendiente', 'pagado');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE estado_adelanto_nomina AS ENUM ('pendiente', 'aprobado', 'descontado', 'rechazado');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE estado_cuenta_por_pagar AS ENUM ('pendiente', 'parcial', 'pagada', 'vencida', 'anulada');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 2. Tablas Principales

CREATE TABLE IF NOT EXISTS profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  role user_role NOT NULL,
  name VARCHAR(150) NOT NULL,
  phone VARCHAR(40) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  compensation JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS estados (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre VARCHAR(100) NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS municipios (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  estado_id UUID NOT NULL REFERENCES estados(id) ON DELETE RESTRICT,
  nombre VARCHAR(120) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS zonas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  municipio_id UUID REFERENCES municipios(id) ON DELETE SET NULL,
  nombre VARCHAR(150) NOT NULL,
  descripcion TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS clientes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT,
  nombre VARCHAR(200) NOT NULL,
  telefono VARCHAR(40) NOT NULL,
  cedula_tipo cedula_tipo NOT NULL DEFAULT 'V',
  cedula_numero VARCHAR(30) NOT NULL,
  direccion TEXT NOT NULL,
  latitud DECIMAL(10,7) NOT NULL,
  longitud DECIMAL(10,7) NOT NULL,
  ubicacion_fuente ubicacion_fuente NOT NULL DEFAULT 'gps',
  zona_id UUID REFERENCES zonas(id) ON DELETE SET NULL,
  limite_credito NUMERIC(14,2) NOT NULL DEFAULT 80.00,
  score_crediticio NUMERIC(5,2),
  saldo_a_favor_usd NUMERIC(14,2) NOT NULL DEFAULT 0.00,
  consentimiento BOOLEAN NOT NULL DEFAULT true,
  activo BOOLEAN NOT NULL DEFAULT true,
  foto_fachada TEXT,
  foto_cliente TEXT,
  foto_identidad TEXT,
  version INTEGER NOT NULL DEFAULT 1,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS productos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  codigo VARCHAR(50),
  sku VARCHAR(100) NOT NULL UNIQUE,
  nombre VARCHAR(255) NOT NULL,
  descripcion TEXT,
  precio_base_contado NUMERIC(14,2) NOT NULL DEFAULT 1.75,
  precio_base_credito NUMERIC(14,2) NOT NULL DEFAULT 2.00,
  activo BOOLEAN NOT NULL DEFAULT true,
  version INTEGER NOT NULL DEFAULT 1,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS pedidos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cliente_id UUID NOT NULL REFERENCES clientes(id) ON DELETE RESTRICT,
  producto VARCHAR(255) NOT NULL DEFAULT 'Galletas Trigo de Oro 90g',
  cantidad INTEGER NOT NULL CHECK (cantidad > 0),
  tipo_venta tipo_venta NOT NULL DEFAULT 'credito',
  tipo_venta_original tipo_venta,
  convertido_a_credito_at TIMESTAMPTZ,
  precio_unitario_usd NUMERIC(14,2) NOT NULL,
  subtotal_usd NUMERIC(14,2) NOT NULL,
  descuento_usd NUMERIC(14,2) NOT NULL DEFAULT 0.00,
  iva_pct NUMERIC(5,2) NOT NULL DEFAULT 16.00,
  iva_usd NUMERIC(14,2) NOT NULL DEFAULT 0.00,
  recargo_mora_usd NUMERIC(14,2) NOT NULL DEFAULT 0.00,
  monto_total_usd NUMERIC(14,2) NOT NULL,
  monto_pagado_usd NUMERIC(14,2) NOT NULL DEFAULT 0.00,
  estado estado_pedido NOT NULL DEFAULT 'captado',
  deuda_estado deuda_estado NOT NULL DEFAULT 'pendiente',
  motivo_rechazo TEXT,
  saldo_condonado_usd NUMERIC(14,2) DEFAULT 0.00,
  cerrado_por UUID REFERENCES profiles(id) ON DELETE SET NULL,
  cerrado_at TIMESTAMPTZ,
  motivo_cierre TEXT,
  supervisor_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  promotor_id UUID NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT,
  cobrador_asignado_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  tasa_bcv NUMERIC(18,6) NOT NULL,
  dias_credito INTEGER NOT NULL DEFAULT 15,
  fecha_vencimiento TIMESTAMPTZ NOT NULL,
  fecha_pedido TIMESTAMPTZ NOT NULL DEFAULT now(),
  fecha_entrega TIMESTAMPTZ,
  version INTEGER NOT NULL DEFAULT 1,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS pedido_detalles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pedido_id UUID NOT NULL REFERENCES pedidos(id) ON DELETE CASCADE,
  producto_id UUID NOT NULL REFERENCES productos(id) ON DELETE RESTRICT,
  producto_nombre VARCHAR(255) NOT NULL,
  cantidad INTEGER NOT NULL CHECK (cantidad > 0),
  precio_unitario_usd NUMERIC(14,2) NOT NULL,
  subtotal_usd NUMERIC(14,2) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS pedidos_historial (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pedido_id UUID NOT NULL REFERENCES pedidos(id) ON DELETE CASCADE,
  estado_anterior estado_pedido,
  estado_nuevo estado_pedido NOT NULL,
  motivo TEXT,
  cambiado_por UUID NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS cobros (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pedido_id UUID NOT NULL REFERENCES pedidos(id) ON DELETE RESTRICT,
  cliente_id UUID NOT NULL REFERENCES clientes(id) ON DELETE RESTRICT,
  registrado_por UUID NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT,
  supervisor_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  cobrador_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  monto NUMERIC(14,2) NOT NULL CHECK (monto > 0),
  moneda moneda_code NOT NULL DEFAULT 'USD',
  tasa_aplicada NUMERIC(18,6) NOT NULL,
  monto_usd NUMERIC(14,2) NOT NULL,
  cambio_usd NUMERIC(14,2),
  cambio_ves NUMERIC(18,2),
  lote_conciliacion_id UUID,
  metodo_pago VARCHAR(50) NOT NULL,
  numero_recibo VARCHAR(50),
  numero_transaccion VARCHAR(60),
  banco_emisor VARCHAR(120),
  verificado BOOLEAN NOT NULL DEFAULT false,
  verificado_por UUID REFERENCES profiles(id) ON DELETE SET NULL,
  verificado_at TIMESTAMPTZ,
  editado_por UUID REFERENCES profiles(id) ON DELETE SET NULL,
  editado_en TIMESTAMPTZ,
  deleted_at TIMESTAMPTZ,
  fecha_cobro TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS visitas_programadas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pedido_id UUID REFERENCES pedidos(id) ON DELETE SET NULL,
  cliente_id UUID NOT NULL REFERENCES clientes(id) ON DELETE CASCADE,
  fecha_programada TIMESTAMPTZ NOT NULL,
  incluye_cobro BOOLEAN NOT NULL DEFAULT true,
  incluye_cambio BOOLEAN NOT NULL DEFAULT false,
  incluye_devolucion BOOLEAN NOT NULL DEFAULT false,
  estado estado_visita NOT NULL DEFAULT 'programada',
  pluscode VARCHAR(40) NOT NULL,
  notas TEXT,
  version INTEGER NOT NULL DEFAULT 1,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS recompensas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tipo tipo_recompensa NOT NULL,
  beneficiario_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  valor_puntos INTEGER NOT NULL,
  condicion JSONB NOT NULL DEFAULT '{}'::jsonb,
  origen JSONB,
  fecha_otorgada TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS kpis_diarios (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  fecha DATE NOT NULL,
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  tipo_kpi tipo_kpi NOT NULL,
  valor NUMERIC(14,2) NOT NULL,
  rol_origen user_role NOT NULL,
  detalle JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS stock_vehiculo (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  supervisor_id UUID NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT,
  producto VARCHAR(255) NOT NULL DEFAULT 'Galletas Trigo de Oro 90g',
  tipo_movimiento tipo_movimiento_stock NOT NULL,
  cantidad INTEGER NOT NULL,
  pedido_id UUID REFERENCES pedidos(id) ON DELETE SET NULL,
  notas TEXT,
  version INTEGER NOT NULL DEFAULT 1,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS devoluciones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pedido_id UUID NOT NULL REFERENCES pedidos(id) ON DELETE RESTRICT,
  cliente_id UUID NOT NULL REFERENCES clientes(id) ON DELETE RESTRICT,
  registrado_por UUID NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT,
  cantidad INTEGER NOT NULL CHECK (cantidad > 0),
  motivo motivo_devolucion NOT NULL,
  ajusta_stock BOOLEAN NOT NULL DEFAULT true,
  ajusta_deuda BOOLEAN NOT NULL DEFAULT true,
  monto_ajuste_usd NUMERIC(14,2) NOT NULL DEFAULT 0.00,
  fecha TIMESTAMPTZ NOT NULL DEFAULT now(),
  version INTEGER NOT NULL DEFAULT 1,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS tasas_cambio (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  fecha DATE NOT NULL,
  moneda_origen moneda_code NOT NULL DEFAULT 'USD',
  moneda_destino moneda_code NOT NULL DEFAULT 'VES',
  tasa NUMERIC(18,6) NOT NULL CHECK (tasa > 0),
  fuente VARCHAR(40) NOT NULL DEFAULT 'BCV',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS configuracion (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  clave VARCHAR(100) NOT NULL UNIQUE,
  valor JSONB NOT NULL,
  descripcion TEXT,
  updated_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. Módulo de Tesorería Multi-Caja y Cuentas por Pagar (ADR-42)

CREATE TABLE IF NOT EXISTS cajas_cuentas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre VARCHAR(150) NOT NULL,
  tipo tipo_caja_cuenta NOT NULL,
  moneda moneda_code NOT NULL DEFAULT 'USD',
  saldo_actual_usd NUMERIC(14,2) NOT NULL DEFAULT 0.00,
  saldo_actual_ves NUMERIC(18,2) NOT NULL DEFAULT 0.00,
  activo BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS categorias_flujo (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  codigo VARCHAR(60) NOT NULL UNIQUE,
  nombre VARCHAR(120) NOT NULL,
  tipo VARCHAR(20) NOT NULL CHECK (tipo IN ('ingreso', 'egreso', 'ambos')),
  es_sistema BOOLEAN NOT NULL DEFAULT false,
  activo BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS proveedores (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre VARCHAR(200) NOT NULL,
  rif VARCHAR(40),
  telefono VARCHAR(40),
  contacto VARCHAR(150),
  notas TEXT,
  activo BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS cuentas_por_pagar (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  proveedor_id UUID NOT NULL REFERENCES proveedores(id) ON DELETE RESTRICT,
  numero_factura VARCHAR(80),
  concepto TEXT NOT NULL,
  categoria VARCHAR(60) NOT NULL,
  fecha_emision DATE NOT NULL,
  fecha_vencimiento DATE NOT NULL,
  moneda_origen moneda_code NOT NULL DEFAULT 'USD',
  monto_original NUMERIC(14,2) NOT NULL,
  tasa_emision NUMERIC(18,6) NOT NULL DEFAULT 1.0,
  monto_total_usd NUMERIC(14,2) NOT NULL,
  monto_pagado_usd NUMERIC(14,2) NOT NULL DEFAULT 0.00,
  saldo_pendiente_usd NUMERIC(14,2) NOT NULL,
  estado estado_cuenta_por_pagar NOT NULL DEFAULT 'pendiente',
  notas TEXT,
  registrado_por UUID NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4. Módulo de Nóminas Híbridas (ADR-43)

CREATE TABLE IF NOT EXISTS nominas_periodos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  codigo VARCHAR(50) NOT NULL UNIQUE,
  fecha_inicio DATE NOT NULL,
  fecha_fin DATE NOT NULL,
  tipo_periodo tipo_periodo_nomina NOT NULL DEFAULT 'semanal',
  estado estado_periodo_nomina NOT NULL DEFAULT 'borrador',
  total_base_usd NUMERIC(14,2) NOT NULL DEFAULT 0.00,
  total_comisiones_usd NUMERIC(14,2) NOT NULL DEFAULT 0.00,
  total_adelantos_usd NUMERIC(14,2) NOT NULL DEFAULT 0.00,
  total_pagar_usd NUMERIC(14,2) NOT NULL DEFAULT 0.00,
  creada_por UUID NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT,
  aprobada_por UUID REFERENCES profiles(id) ON DELETE SET NULL,
  pagada_en TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS nominas_detalles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nomina_periodo_id UUID NOT NULL REFERENCES nominas_periodos(id) ON DELETE CASCADE,
  colaborador_id UUID NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT,
  rol user_role NOT NULL,
  salario_base_usd NUMERIC(14,2) NOT NULL DEFAULT 0.00,
  comisiones_ventas_usd NUMERIC(14,2) NOT NULL DEFAULT 0.00,
  comisiones_cobranza_usd NUMERIC(14,2) NOT NULL DEFAULT 0.00,
  bonos_usd NUMERIC(14,2) NOT NULL DEFAULT 0.00,
  adelantos_usd NUMERIC(14,2) NOT NULL DEFAULT 0.00,
  deducciones_usd NUMERIC(14,2) NOT NULL DEFAULT 0.00,
  neto_pagar_usd NUMERIC(14,2) NOT NULL DEFAULT 0.00,
  moneda_pago moneda_code NOT NULL DEFAULT 'USD',
  tasa_pago NUMERIC(18,6) NOT NULL DEFAULT 1.0,
  neto_pagar_ves NUMERIC(18,2),
  estado estado_detalle_nomina NOT NULL DEFAULT 'pendiente',
  caja_origen_id UUID REFERENCES cajas_cuentas(id) ON DELETE SET NULL,
  flujo_caja_movimiento_id UUID,
  recibo_firmado_url VARCHAR(255),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS flujo_caja_movimientos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  caja_cuenta_id UUID NOT NULL REFERENCES cajas_cuentas(id) ON DELETE RESTRICT,
  caja_destino_id UUID REFERENCES cajas_cuentas(id) ON DELETE SET NULL,
  tipo tipo_movimiento_caja NOT NULL,
  categoria VARCHAR(60) NOT NULL,
  monto NUMERIC(14,2) NOT NULL CHECK (monto > 0),
  moneda moneda_code NOT NULL DEFAULT 'USD',
  monto_usd NUMERIC(14,2) NOT NULL,
  tasa_aplicada NUMERIC(18,6) NOT NULL DEFAULT 1.0,
  referencia VARCHAR(100),
  comprobante_url VARCHAR(255),
  estado estado_movimiento_caja NOT NULL DEFAULT 'aprobado',
  registrado_por UUID NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT,
  aprobado_por UUID REFERENCES profiles(id) ON DELETE SET NULL,
  pedido_id UUID REFERENCES pedidos(id) ON DELETE SET NULL,
  cobro_id UUID REFERENCES cobros(id) ON DELETE SET NULL,
  nomina_detalle_id UUID REFERENCES nominas_detalles(id) ON DELETE SET NULL,
  proveedor_id UUID REFERENCES proveedores(id) ON DELETE SET NULL,
  cuenta_por_pagar_id UUID REFERENCES cuentas_por_pagar(id) ON DELETE SET NULL,
  gasto_reembolsado_id UUID REFERENCES flujo_caja_movimientos(id) ON DELETE SET NULL,
  fecha TIMESTAMPTZ NOT NULL DEFAULT now(),
  notas TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS pagos_proveedores (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cuenta_por_pagar_id UUID NOT NULL REFERENCES cuentas_por_pagar(id) ON DELETE CASCADE,
  proveedor_id UUID NOT NULL REFERENCES proveedores(id) ON DELETE RESTRICT,
  caja_origen_id UUID NOT NULL REFERENCES cajas_cuentas(id) ON DELETE RESTRICT,
  flujo_caja_movimiento_id UUID NOT NULL REFERENCES flujo_caja_movimientos(id) ON DELETE RESTRICT,
  moneda_pago moneda_code NOT NULL DEFAULT 'USD',
  monto_original NUMERIC(14,2) NOT NULL,
  tasa_aplicada NUMERIC(18,6) NOT NULL DEFAULT 1.0,
  monto_usd NUMERIC(14,2) NOT NULL,
  referencia VARCHAR(100),
  notas TEXT,
  fecha_pago TIMESTAMPTZ NOT NULL DEFAULT now(),
  registrado_por UUID NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS nominas_adelantos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  colaborador_id UUID NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT,
  monto_usd NUMERIC(14,2) NOT NULL CHECK (monto_usd > 0),
  saldo_restante_usd NUMERIC(14,2) NOT NULL,
  fecha_solicitud DATE NOT NULL DEFAULT CURRENT_DATE,
  motivo TEXT NOT NULL,
  estado estado_adelanto_nomina NOT NULL DEFAULT 'pendiente',
  aprobado_por UUID REFERENCES profiles(id) ON DELETE SET NULL,
  nomina_periodo_id UUID REFERENCES nominas_periodos(id) ON DELETE SET NULL,
  nomina_detalle_id UUID REFERENCES nominas_detalles(id) ON DELETE SET NULL,
  caja_origen_id UUID REFERENCES cajas_cuentas(id) ON DELETE SET NULL,
  flujo_caja_movimiento_id UUID REFERENCES flujo_caja_movimientos(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 5. Índices Críticos de Rendimiento y Delta-Sync Offline

CREATE INDEX IF NOT EXISTS idx_pedidos_estado ON pedidos(estado);
CREATE INDEX IF NOT EXISTS idx_pedidos_cliente ON pedidos(cliente_id);
CREATE INDEX IF NOT EXISTS idx_pedidos_supervisor ON pedidos(supervisor_id);
CREATE INDEX IF NOT EXISTS idx_pedidos_promotor ON pedidos(promotor_id);
CREATE INDEX IF NOT EXISTS idx_pedidos_cobrador ON pedidos(cobrador_asignado_id) WHERE deuda_estado = 'vencido';
CREATE INDEX IF NOT EXISTS idx_pedidos_vencimiento ON pedidos(fecha_vencimiento) WHERE deuda_estado <> 'pagado';
CREATE INDEX IF NOT EXISTS idx_pedidos_entrega ON pedidos(fecha_entrega) WHERE fecha_entrega IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_pedidos_updated ON pedidos(updated_at);

CREATE INDEX IF NOT EXISTS idx_cobros_pedido ON cobros(pedido_id);
CREATE INDEX IF NOT EXISTS idx_cobros_cliente ON cobros(cliente_id);
CREATE INDEX IF NOT EXISTS idx_cobros_fecha ON cobros(fecha_cobro);
CREATE INDEX IF NOT EXISTS idx_cobros_registrado_por ON cobros(registrado_por);
CREATE INDEX IF NOT EXISTS idx_cobros_cobrador ON cobros(cobrador_id) WHERE cobrador_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_cobros_supervisor ON cobros(supervisor_id) WHERE supervisor_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_cobros_metodo_usd ON cobros(metodo_pago) WHERE metodo_pago = 'efectivo_usd';
CREATE INDEX IF NOT EXISTS idx_cobros_transaccion ON cobros(numero_transaccion, banco_emisor) WHERE numero_transaccion IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_clientes_user ON clientes(user_id);
CREATE INDEX IF NOT EXISTS idx_clientes_zona ON clientes(zona_id);
CREATE INDEX IF NOT EXISTS idx_clientes_updated ON clientes(updated_at);

CREATE INDEX IF NOT EXISTS idx_stock_supervisor ON stock_vehiculo(supervisor_id);
CREATE INDEX IF NOT EXISTS idx_stock_updated ON stock_vehiculo(updated_at);
CREATE INDEX IF NOT EXISTS idx_devoluciones_pedido ON devoluciones(pedido_id);
CREATE INDEX IF NOT EXISTS idx_devoluciones_updated ON devoluciones(updated_at);
CREATE INDEX IF NOT EXISTS idx_visitas_updated ON visitas_programadas(updated_at);
CREATE INDEX IF NOT EXISTS idx_tasas_fecha ON tasas_cambio(fecha DESC);
CREATE INDEX IF NOT EXISTS idx_flujo_caja_fecha ON flujo_caja_movimientos(fecha DESC);
CREATE INDEX IF NOT EXISTS idx_cxp_proveedor ON cuentas_por_pagar(proveedor_id);
