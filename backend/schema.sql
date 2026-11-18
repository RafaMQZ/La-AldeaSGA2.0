-- =========================================================================
-- ESQUEMA DE BASE DE DATOS EN POSTGRESQL: SGA LA ALDEA (HU-1 a HU-13)
-- =========================================================================

-- Para crear la base de datos en PostgreSQL (ejecutar desde psql o pgAdmin):
-- CREATE DATABASE sga_la_aldea WITH ENCODING 'UTF8';
-- \c sga_la_aldea;

-- Tipos ENUM personalizados para PostgreSQL
DO $$ BEGIN
    CREATE TYPE rol_usuario_enum AS ENUM ('ADMINISTRADOR', 'TRABAJADOR');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE tipo_nodo_enum AS ENUM ('POZO', 'VALVULA', 'SECTOR_RIEGO', 'UNION_T');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE estado_operativo_enum AS ENUM ('OPERATIVO', 'AVERIADO_BLOQUEADO');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE estado_valvula_enum AS ENUM ('ABIERTA', 'CERRADA');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE tipo_flujo_abono_enum AS ENUM ('INGRESO_VENTA', 'PAGO_COMPRA');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE tipo_notificacion_enum AS ENUM ('CAMBIO_LLAVE', 'DEUDA_CLIENTE', 'REPORTE_DIARIO', 'SISTEMA');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- 1. HU-1: Usuarios y Roles (ADMINISTRADOR / TRABAJADOR)
CREATE TABLE IF NOT EXISTS usuarios (
  id VARCHAR(64) PRIMARY KEY,
  nombre_completo VARCHAR(150) NOT NULL,
  username VARCHAR(80) NOT NULL UNIQUE,
  password VARCHAR(150) NOT NULL,
  rol rol_usuario_enum NOT NULL,
  telefono VARCHAR(40) NULL,
  activo BOOLEAN NOT NULL DEFAULT TRUE,
  fecha_creacion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 2. HU-3 y HU-4: Mapas, Nodos de Red Hidráulica y Tuberías
CREATE TABLE IF NOT EXISTS mapas_fondo (
  id VARCHAR(64) PRIMARY KEY,
  nombre VARCHAR(120) NOT NULL,
  imagen_url VARCHAR(255) NOT NULL,
  activo BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS nodos_red (
  id VARCHAR(64) PRIMARY KEY,
  mapa_id VARCHAR(64) NOT NULL REFERENCES mapas_fondo(id) ON DELETE CASCADE,
  codigo_etiqueta VARCHAR(80) NOT NULL,
  tipo tipo_nodo_enum NOT NULL,
  pos_x_porcentaje NUMERIC(8,4) NOT NULL,
  pos_y_porcentaje NUMERIC(8,4) NOT NULL,
  estado_operativo estado_operativo_enum NOT NULL DEFAULT 'OPERATIVO',
  estado_valvula estado_valvula_enum NOT NULL DEFAULT 'CERRADA',
  actualizado_por VARCHAR(64) NULL REFERENCES usuarios(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS tuberias_conexiones (
  id VARCHAR(64) PRIMARY KEY,
  mapa_id VARCHAR(64) NOT NULL REFERENCES mapas_fondo(id) ON DELETE CASCADE,
  nodo_a_id VARCHAR(64) NOT NULL REFERENCES nodos_red(id) ON DELETE CASCADE,
  nodo_b_id VARCHAR(64) NOT NULL REFERENCES nodos_red(id) ON DELETE CASCADE,
  operativa BOOLEAN NOT NULL DEFAULT TRUE,
  puntos_control_json JSONB NULL,
  CONSTRAINT chk_no_bucle CHECK (nodo_a_id <> nodo_b_id)
);

-- 3. HU-2: Historial de Riego (Apertura y Cierre de Llaves)
CREATE TABLE IF NOT EXISTS historial_riego (
  id VARCHAR(64) PRIMARY KEY,
  nodo_id VARCHAR(64) NOT NULL REFERENCES nodos_red(id) ON DELETE CASCADE,
  codigo_etiqueta VARCHAR(80) NOT NULL,
  estado_anterior estado_valvula_enum NOT NULL,
  estado_nuevo estado_valvula_enum NOT NULL,
  usuario_id VARCHAR(64) NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  usuario_nombre VARCHAR(150) NOT NULL,
  fecha_hora TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  sincronizado_offline BOOLEAN NOT NULL DEFAULT FALSE,
  motivo VARCHAR(255) NULL
);

-- 4. HU-12 y HU-13: Parcelas, Historial de Cultivos y Notas de Parcelas
CREATE TABLE IF NOT EXISTS parcelas (
  id VARCHAR(64) PRIMARY KEY,
  codigo VARCHAR(40) NOT NULL UNIQUE,
  nombre VARCHAR(120) NOT NULL,
  superficie_ha NUMERIC(8,2) NOT NULL DEFAULT 1.00,
  ubicacion VARCHAR(150) NULL,
  sector_riego_id VARCHAR(64) NULL REFERENCES nodos_red(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS cultivos_parcela (
  id VARCHAR(64) PRIMARY KEY,
  parcela_id VARCHAR(64) NOT NULL REFERENCES parcelas(id) ON DELETE CASCADE,
  nombre_cultivo VARCHAR(120) NOT NULL,
  variedad VARCHAR(120) NULL,
  fecha_inicio DATE NOT NULL,
  fecha_fin DATE NULL,
  datos_ciclo TEXT NOT NULL,
  estado_ciclo VARCHAR(60) NOT NULL DEFAULT 'EN_CURSO',
  activo BOOLEAN NOT NULL DEFAULT TRUE,
  registrado_por VARCHAR(150) NULL
);

CREATE TABLE IF NOT EXISTS notas_parcela (
  id VARCHAR(64) PRIMARY KEY,
  parcela_id VARCHAR(64) NOT NULL REFERENCES parcelas(id) ON DELETE CASCADE,
  contenido TEXT NOT NULL,
  fecha_registro TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  usuario_id VARCHAR(64) NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  usuario_nombre VARCHAR(150) NOT NULL
);

-- 5. HU-5, HU-6, HU-8, HU-9: Categorías y Compras / Egresos
CREATE TABLE IF NOT EXISTS categorias_egreso (
  id SERIAL PRIMARY KEY,
  nombre VARCHAR(100) NOT NULL
);

CREATE TABLE IF NOT EXISTS egresos (
  id VARCHAR(64) PRIMARY KEY,
  fecha_operacion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  categoria_id INT NOT NULL DEFAULT 1 REFERENCES categorias_egreso(id),
  categoria_nombre VARCHAR(100) DEFAULT 'Insumos Agrícolas',
  producto_concepto VARCHAR(150) NOT NULL,
  cantidad NUMERIC(10,2) NOT NULL DEFAULT 1.00,
  unidad_medida VARCHAR(40) NOT NULL DEFAULT 'Unidad',
  precio_unitario NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  parcela_id VARCHAR(64) NULL REFERENCES parcelas(id) ON DELETE SET NULL,
  monto_total NUMERIC(12,2) NOT NULL,
  monto_pagado NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  saldo_pendiente NUMERIC(12,2) GENERATED ALWAYS AS (monto_total - monto_pagado) STORED,
  metodo_pago VARCHAR(50) NOT NULL DEFAULT 'EFECTIVO',
  proveedor_acreedor VARCHAR(150) NULL,
  anotacion TEXT NULL,
  foto_comprobante_url VARCHAR(255) NULL,
  creado_por VARCHAR(64) NOT NULL REFERENCES usuarios(id),
  registrado_por VARCHAR(150) NULL,
  eliminado BOOLEAN NOT NULL DEFAULT FALSE
);

-- 6. HU-5, HU-6, HU-7, HU-9: Ventas y Deudas de Clientes
CREATE TABLE IF NOT EXISTS ventas (
  id VARCHAR(64) PRIMARY KEY,
  fecha_operacion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  producto VARCHAR(150) NOT NULL,
  parcela_origen_id VARCHAR(64) NULL REFERENCES parcelas(id) ON DELETE SET NULL,
  tipo_metrica VARCHAR(50) NOT NULL DEFAULT 'PESO',
  unidad_medida VARCHAR(40) NOT NULL DEFAULT 'Tonelada',
  cantidad NUMERIC(10,2) NOT NULL,
  precio_unitario NUMERIC(12,2) NOT NULL,
  monto_total NUMERIC(12,2) NOT NULL,
  monto_cobrado NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  saldo_pendiente NUMERIC(12,2) GENERATED ALWAYS AS (monto_total - monto_cobrado) STORED,
  cliente VARCHAR(150) NOT NULL,
  anotacion TEXT NULL,
  foto_ticket_bascula_url VARCHAR(255) NULL,
  creado_por VARCHAR(64) NOT NULL REFERENCES usuarios(id),
  registrado_por VARCHAR(150) NULL,
  eliminado BOOLEAN NOT NULL DEFAULT FALSE
);

-- 7. HU-7 y HU-8: Abonos a Ventas y Compras
CREATE TABLE IF NOT EXISTS abonos (
  id VARCHAR(64) PRIMARY KEY,
  fecha_abono TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  tipo_flujo tipo_flujo_abono_enum NOT NULL,
  egreso_id VARCHAR(64) NULL REFERENCES egresos(id) ON DELETE CASCADE,
  venta_id VARCHAR(64) NULL REFERENCES ventas(id) ON DELETE CASCADE,
  monto NUMERIC(12,2) NOT NULL CHECK (monto > 0),
  metodo_pago VARCHAR(50) NOT NULL DEFAULT 'EFECTIVO',
  foto_recibo_url VARCHAR(255) NULL,
  anotacion TEXT NULL,
  creado_por VARCHAR(64) NOT NULL REFERENCES usuarios(id),
  registrado_por VARCHAR(150) NULL
);

-- 8. HU-10 y HU-11: Actividades de Trabajadores (con soporte Offline)
CREATE TABLE IF NOT EXISTS actividades (
  id VARCHAR(64) PRIMARY KEY,
  tipo_actividad VARCHAR(80) NOT NULL,
  descripcion TEXT NOT NULL,
  parcela_id VARCHAR(64) NULL REFERENCES parcelas(id) ON DELETE SET NULL,
  parcela_nombre VARCHAR(120) NULL,
  trabajador_id VARCHAR(64) NOT NULL REFERENCES usuarios(id),
  trabajador_nombre VARCHAR(150) NOT NULL,
  fecha DATE NOT NULL,
  hora TIME NOT NULL,
  fecha_hora TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  creada_offline BOOLEAN NOT NULL DEFAULT FALSE,
  estado_sincronizacion VARCHAR(40) NOT NULL DEFAULT 'SINCRONIZADA'
);

-- 9. HU-2, HU-7, HU-10: Notificaciones para el Administrador
CREATE TABLE IF NOT EXISTS notificaciones (
  id VARCHAR(64) PRIMARY KEY,
  tipo tipo_notificacion_enum NOT NULL,
  titulo VARCHAR(180) NOT NULL,
  mensaje TEXT NOT NULL,
  fecha_hora TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  leida BOOLEAN NOT NULL DEFAULT FALSE,
  referencia_id VARCHAR(64) NULL,
  datos_extra_json JSONB NULL
);

-- Índices para optimizar consultas de reportes (HU-5, HU-6, HU-10, HU-12, HU-13)
CREATE INDEX IF NOT EXISTS idx_egresos_fecha ON egresos(fecha_operacion);
CREATE INDEX IF NOT EXISTS idx_egresos_producto ON egresos(producto_concepto);
CREATE INDEX IF NOT EXISTS idx_ventas_fecha ON ventas(fecha_operacion);
CREATE INDEX IF NOT EXISTS idx_ventas_producto ON ventas(producto);
CREATE INDEX IF NOT EXISTS idx_ventas_cliente ON ventas(cliente);
CREATE INDEX IF NOT EXISTS idx_actividades_fecha ON actividades(fecha);
CREATE INDEX IF NOT EXISTS idx_cultivos_parcela ON cultivos_parcela(parcela_id, activo);
CREATE INDEX IF NOT EXISTS idx_notas_parcela_fecha ON notas_parcela(parcela_id, fecha_registro);
