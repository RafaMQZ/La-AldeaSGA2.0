export type RolUsuario = 'ADMINISTRADOR' | 'TRABAJADOR';

export type ModuloSistema =
  | 'MAPA_RIEGO'
  | 'ACTIVIDADES'
  | 'PARCELAS'
  | 'COMPRAS'
  | 'VENTAS_DEUDAS'
  | 'TRANSACCIONES'
  | 'PRECIOS'
  | 'USUARIOS';

export interface Usuario {
  id: string;
  nombre_completo: string;
  username: string;
  password?: string;
  rol: RolUsuario;
  telefono: string;
  activo: boolean;
  fecha_creacion: string;
}

export type TipoNodo = 'POZO' | 'VALVULA' | 'SECTOR_RIEGO';
export type EstadoOperativo = 'OPERATIVO' | 'AVERIADO_BLOQUEADO';
export type EstadoValvula = 'ABIERTA' | 'CERRADA';
export type ModoEdicion =
  | 'VER_Y_MOVER'
  | 'MOVER_ELEMENTO'
  | 'AGREGAR_POZO'
  | 'AGREGAR_VALVULA'
  | 'AGREGAR_SECTOR'
  | 'CONECTAR_TUBO'
  | 'AGREGAR_VERTICE';

export interface Punto2D {
  x: number; // Porcentaje X (0 a 100)
  y: number; // Porcentaje Y (0 a 100)
}

export interface NodoAgua {
  id: string;
  codigoEtiqueta: string;
  tipo: TipoNodo;
  posXPorcentaje: number;
  posYPorcentaje: number;
  estadoOperativo: EstadoOperativo;
  estadoValvula?: EstadoValvula;
}

export interface TuberiaAgua {
  id: string;
  nodoAId: string;
  nodoBId: string;
  operativa: boolean;
  puntosControl?: Punto2D[];
}

export interface RedSincronizacion {
  mapa_id?: string;
  usuario_id?: string;
  nodos: NodoAgua[];
  tuberias: TuberiaAgua[];
}

export interface HistorialRiego {
  id: string;
  nodo_id: string;
  codigo_etiqueta: string;
  estado_anterior: EstadoValvula;
  estado_nuevo: EstadoValvula;
  usuario_id: string;
  usuario_nombre: string;
  fecha_hora: string;
  sincronizado_offline: boolean;
  pendiente_sincronizar?: boolean;
  motivo?: string;
}

export interface Abono {
  id: string;
  fecha_abono: string;
  tipo_flujo: 'INGRESO_VENTA' | 'PAGO_COMPRA';
  egreso_id?: string | null;
  venta_id?: string | null;
  monto: number;
  metodo_pago: string;
  anotacion?: string | null;
  creado_por: string;
  registrado_por: string;
}

export interface Compra {
  id: string;
  fecha_operacion: string;
  categoria_id: number;
  categoria_nombre: string;
  producto_concepto: string;
  cantidad: number;
  unidad_medida: string;
  precio_unitario: number;
  parcela_id?: string | null;
  monto_total: number;
  monto_pagado: number;
  saldo_pendiente: number;
  estado_pago: 'LIQUIDADA' | 'PENDIENTE_DE_PAGO';
  metodo_pago: string;
  proveedor_acreedor: string;
  anotacion: string | null;
  creado_por: string;
  registrado_por: string;
  abonos?: Abono[];
}

export interface Venta {
  id: string;
  fecha_operacion: string;
  producto: string;
  parcela_origen_id?: string | null;
  tipo_metrica: string;
  unidad_medida: string;
  cantidad: number;
  precio_unitario: number;
  monto_total: number;
  monto_cobrado: number;
  saldo_pendiente: number;
  estado_pago: 'LIQUIDADA' | 'PENDIENTE_DE_PAGO';
  cliente: string;
  anotacion: string | null;
  creado_por: string;
  registrado_por: string;
  abonos?: Abono[];
}

export interface DeudaCliente {
  cliente: string;
  numero_adeudos: number;
  importe_pendiente: number;
  ventas_pendientes: Venta[];
}

export interface TransaccionReporte {
  id: string;
  tipo: 'VENTA' | 'COMPRA' | 'ABONO_CLIENTE' | 'ABONO_PROVEEDOR';
  fecha: string;
  concepto: string;
  contraparte: string;
  importe: number;
  monto_pagado_o_cobrado: number;
  saldo_pendiente: number;
  estado_pago: string;
  observaciones: string;
}

export interface ResultadoTransacciones {
  periodo: { desde: string; hasta: string; modo: string };
  totalRegistros: number;
  totalVentas: number;
  totalCompras: number;
  balanceNeto: number;
  transacciones: TransaccionReporte[];
  mensajeVacio: string | null;
}

export interface EvolucionPrecioItem {
  id: string;
  producto: string;
  origen: 'COMPRA' | 'VENTA';
  fecha: string;
  contraparte: string;
  unidad_medida: string;
  cantidad: number;
  precio_unitario: number;
  monto_total: number;
  orden: number;
  diferenciaAnteriorMonto: number;
  variacionAnteriorPorcentaje: number;
  esMasBajo: boolean;
  esMasAlto: boolean;
}

export interface ResultadoComparacionPrecios {
  productosDisponibles: string[];
  productoSeleccionado: string;
  periodo: { desde: string; hasta: string };
  precioMinimo: EvolucionPrecioItem | null;
  precioMaximo: EvolucionPrecioItem | null;
  precioPromedio: number;
  variacionTotalMonto: number;
  variacionTotalPorcentaje: number;
  evolucionTabular: EvolucionPrecioItem[];
}

export type TipoActividad =
  | 'RIEGO'
  | 'SIEMBRA'
  | 'COSECHA'
  | 'FERTILIZACION'
  | 'FUMIGACION'
  | 'MANTENIMIENTO'
  | 'SUPERVISION'
  | 'OTRA';

export interface Actividad {
  id: string;
  tipo_actividad: TipoActividad;
  descripcion: string;
  parcela_id?: string | null;
  parcela_nombre?: string | null;
  trabajador_id: string;
  trabajador_nombre: string;
  fecha: string;
  hora: string;
  fecha_hora: string;
  creada_offline: boolean;
  estado_sincronizacion: 'SINCRONIZADA' | 'PENDIENTE_SINCRONIZACION' | 'ERROR_SINCRONIZACION';
}

export interface ReporteDiarioActividades {
  fecha: string;
  horaCorteConfigurada: string;
  generadoEn: string;
  totalActividades: number;
  conteoPorTipo: Record<string, number>;
  actividades: Actividad[];
  sinActividades: boolean;
  mensajeEstado: string;
}

export interface CultivoParcela {
  id: string;
  parcela_id: string;
  nombre_cultivo: string;
  variedad: string;
  fecha_inicio: string;
  fecha_fin: string | null;
  datos_ciclo: string;
  estado_ciclo: 'EN_CURSO' | 'FINALIZADO';
  activo: boolean;
  registrado_por: string;
}

export interface NotaParcela {
  id: string;
  parcela_id: string;
  contenido: string;
  fecha_registro: string;
  usuario_id: string;
  usuario_nombre: string;
}

export interface Parcela {
  id: string;
  codigo: string;
  nombre: string;
  superficie_ha: number;
  ubicacion: string;
  sector_riego_id?: string | null;
  cultivoActual: CultivoParcela | null;
  historialCultivos: CultivoParcela[];
  notas: NotaParcela[];
}

export interface Notificacion {
  id: string;
  tipo: 'CAMBIO_LLAVE' | 'DEUDA_CLIENTE' | 'REPORTE_DIARIO' | 'SISTEMA';
  titulo: string;
  mensaje: string;
  fecha_hora: string;
  leida: boolean;
  referencia_id?: string;
  datos_extra?: any;
}
