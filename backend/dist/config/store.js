"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.store = void 0;
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const postgresSync_1 = require("../services/postgresSync");
const DATA_DIR = path_1.default.join(__dirname, '../../data');
const DATA_FILE = path_1.default.join(DATA_DIR, 'sga_database.json');
function getTodayStr() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}
function createInitialSeed() {
    const hoy = getTodayStr();
    return {
        usuarios: [
            {
                id: 'usr-admin-01',
                nombre_completo: 'Rafael Administrador General',
                username: 'admin',
                password: '123',
                rol: 'ADMINISTRADOR',
                telefono: '614-100-2000',
                activo: true,
                fecha_creacion: '2026-01-10T08:00:00.000Z'
            },
            {
                id: 'usr-trab-01',
                nombre_completo: 'Juan Pérez (Riego y Campo)',
                username: 'juan',
                password: '123',
                rol: 'TRABAJADOR',
                telefono: '614-555-0192',
                activo: true,
                fecha_creacion: '2026-01-15T09:00:00.000Z'
            },
            {
                id: 'usr-trab-02',
                nombre_completo: 'Miguel Hernández (Operador Agrícola)',
                username: 'miguel',
                password: '123',
                rol: 'TRABAJADOR',
                telefono: '614-555-0344',
                activo: true,
                fecha_creacion: '2026-02-01T08:30:00.000Z'
            }
        ],
        nodos: [
            { id: 'pozo-1', codigoEtiqueta: 'POZ-Norte-1', tipo: 'POZO', posXPorcentaje: 18, posYPorcentaje: 24, estadoOperativo: 'OPERATIVO', estadoValvula: 'ABIERTA' },
            { id: 'pozo-2', codigoEtiqueta: 'POZ-Sur-2', tipo: 'POZO', posXPorcentaje: 20, posYPorcentaje: 75, estadoOperativo: 'OPERATIVO', estadoValvula: 'ABIERTA' },
            { id: 'val-1', codigoEtiqueta: 'VAL-Principal-A', tipo: 'VALVULA', posXPorcentaje: 36, posYPorcentaje: 28, estadoOperativo: 'OPERATIVO', estadoValvula: 'CERRADA' },
            { id: 'val-2', codigoEtiqueta: 'VAL-Crucero-Central', tipo: 'VALVULA', posXPorcentaje: 52, posYPorcentaje: 45, estadoOperativo: 'OPERATIVO', estadoValvula: 'CERRADA' },
            { id: 'val-3', codigoEtiqueta: 'VAL-Derivacion-Norte', tipo: 'VALVULA', posXPorcentaje: 64, posYPorcentaje: 25, estadoOperativo: 'OPERATIVO', estadoValvula: 'CERRADA' },
            { id: 'val-4', codigoEtiqueta: 'VAL-Derivacion-Sur', tipo: 'VALVULA', posXPorcentaje: 45, posYPorcentaje: 72, estadoOperativo: 'OPERATIVO', estadoValvula: 'CERRADA' },
            { id: 'val-5', codigoEtiqueta: 'VAL-Acceso-Este', tipo: 'VALVULA', posXPorcentaje: 68, posYPorcentaje: 62, estadoOperativo: 'OPERATIVO', estadoValvula: 'CERRADA' },
            { id: 'sec-1', codigoEtiqueta: 'SEC-Parcela-Norte', tipo: 'SECTOR_RIEGO', posXPorcentaje: 82, posYPorcentaje: 24, estadoOperativo: 'OPERATIVO', estadoValvula: 'CERRADA' },
            { id: 'sec-2', codigoEtiqueta: 'SEC-Parcela-Central', tipo: 'SECTOR_RIEGO', posXPorcentaje: 83, posYPorcentaje: 48, estadoOperativo: 'OPERATIVO', estadoValvula: 'CERRADA' },
            { id: 'sec-3', codigoEtiqueta: 'SEC-Parcela-Sur', tipo: 'SECTOR_RIEGO', posXPorcentaje: 82, posYPorcentaje: 74, estadoOperativo: 'OPERATIVO', estadoValvula: 'CERRADA' }
        ],
        tuberias: [
            { id: 'tub-1', nodoAId: 'pozo-1', nodoBId: 'val-1', operativa: true, puntosControl: [] },
            { id: 'tub-2', nodoAId: 'val-1', nodoBId: 'val-3', operativa: true, puntosControl: [] },
            { id: 'tub-3', nodoAId: 'val-3', nodoBId: 'sec-1', operativa: true, puntosControl: [] },
            { id: 'tub-4', nodoAId: 'val-1', nodoBId: 'val-2', operativa: true, puntosControl: [] },
            { id: 'tub-5', nodoAId: 'val-2', nodoBId: 'sec-2', operativa: true, puntosControl: [] },
            { id: 'tub-6', nodoAId: 'pozo-2', nodoBId: 'val-4', operativa: true, puntosControl: [] },
            { id: 'tub-7', nodoAId: 'val-4', nodoBId: 'val-2', operativa: true, puntosControl: [] },
            { id: 'tub-8', nodoAId: 'val-4', nodoBId: 'val-5', operativa: true, puntosControl: [] },
            { id: 'tub-9', nodoAId: 'val-5', nodoBId: 'sec-3', operativa: true, puntosControl: [] },
            { id: 'tub-10', nodoAId: 'val-2', nodoBId: 'val-5', operativa: true, puntosControl: [] }
        ],
        historial_riego: [
            {
                id: 'hr-01',
                nodo_id: 'val-1',
                codigo_etiqueta: 'VAL-Principal-A',
                estado_anterior: 'CERRADA',
                estado_nuevo: 'ABIERTA',
                usuario_id: 'usr-trab-01',
                usuario_nombre: 'Juan Pérez (Riego y Campo)',
                fecha_hora: `${hoy}T07:30:00`,
                sincronizado_offline: false,
                motivo: 'Apertura para riego matutino en Sector Norte'
            },
            {
                id: 'hr-02',
                nodo_id: 'val-1',
                codigo_etiqueta: 'VAL-Principal-A',
                estado_anterior: 'ABIERTA',
                estado_nuevo: 'CERRADA',
                usuario_id: 'usr-trab-01',
                usuario_nombre: 'Juan Pérez (Riego y Campo)',
                fecha_hora: `${hoy}T11:15:00`,
                sincronizado_offline: false,
                motivo: 'Cierre tras completar turno de riego'
            }
        ],
        parcelas: [
            {
                id: 'parc-01',
                codigo: 'PAR-01',
                nombre: 'Parcela Norte - El Álamo',
                superficie_ha: 12.5,
                ubicacion: 'Sector Norte del Rancho',
                sector_riego_id: 'sec-1'
            },
            {
                id: 'parc-02',
                codigo: 'PAR-02',
                nombre: 'Parcela Central - Las Nogaleras',
                superficie_ha: 18.0,
                ubicacion: 'Sector Central junto al camino principal',
                sector_riego_id: 'sec-2'
            },
            {
                id: 'parc-03',
                codigo: 'PAR-03',
                nombre: 'Parcela Sur - San Isidro',
                superficie_ha: 10.0,
                ubicacion: 'Colindancia Sur Pozo 2',
                sector_riego_id: 'sec-3'
            }
        ],
        cultivos_parcela: [
            {
                id: 'cult-hist-01',
                parcela_id: 'parc-01',
                nombre_cultivo: 'Avena Forrajera',
                variedad: 'Chihuahua O-25',
                fecha_inicio: '2025-10-01',
                fecha_fin: '2026-03-20',
                datos_ciclo: 'Ciclo Otoño-Invierno (170 días). Rendimiento obtenido: 8.4 ton/ha. Riego de auxilio cada 21 días.',
                estado_ciclo: 'FINALIZADO',
                activo: false,
                registrado_por: 'Rafael Administrador General'
            },
            {
                id: 'cult-act-01',
                parcela_id: 'parc-01',
                nombre_cultivo: 'Alfalfa Verde',
                variedad: 'Cuf-101 Alta Producción',
                fecha_inicio: '2026-04-05',
                fecha_fin: null,
                datos_ciclo: 'Ciclo Primavera-Verano perenne. Cortes programados cada 28-32 días. Densidad 35 kg/ha.',
                estado_ciclo: 'EN_CURSO',
                activo: true,
                registrado_por: 'Rafael Administrador General'
            },
            {
                id: 'cult-hist-02',
                parcela_id: 'parc-02',
                nombre_cultivo: 'Sorgo Forrajero',
                variedad: 'Silage King',
                fecha_inicio: '2025-05-15',
                fecha_fin: '2025-10-30',
                datos_ciclo: 'Ciclo Verano 2025. Ensilaje completo. Fertilización nitrogenada fraccionada.',
                estado_ciclo: 'FINALIZADO',
                activo: false,
                registrado_por: 'Rafael Administrador General'
            },
            {
                id: 'cult-act-02',
                parcela_id: 'parc-02',
                nombre_cultivo: 'Nuez Pecana',
                variedad: 'Western Schley / Wichita',
                fecha_inicio: '2026-01-15',
                fecha_fin: null,
                datos_ciclo: 'Ciclo Anual 2026. Etapa de llenado y cosecha. Riego presurizado y aplicación foliar de Zinc.',
                estado_ciclo: 'EN_CURSO',
                activo: true,
                registrado_por: 'Rafael Administrador General'
            },
            {
                id: 'cult-act-03',
                parcela_id: 'parc-03',
                nombre_cultivo: 'Maíz Forrajero',
                variedad: 'Pioneer P3025W',
                fecha_inicio: '2026-05-10',
                fecha_fin: null,
                datos_ciclo: 'Ciclo Primavera-Otoño (140 días). Densidad 85,000 plantas/ha para picado en verde.',
                estado_ciclo: 'EN_CURSO',
                activo: true,
                registrado_por: 'Rafael Administrador General'
            }
        ],
        notas_parcela: [
            {
                id: 'np-01',
                parcela_id: 'parc-01',
                contenido: 'Se realizó nivelación láser previo a la siembra de Alfalfa y limpieza de regaderas laterales.',
                fecha_registro: '2026-04-02T09:15:00',
                usuario_id: 'usr-admin-01',
                usuario_nombre: 'Rafael Administrador General'
            },
            {
                id: 'np-02',
                parcela_id: 'parc-01',
                contenido: 'Aplicación de fertilizante fosforado post-corte y revisión de humedad a 40 cm de profundidad.',
                fecha_registro: `${hoy}T08:40:00`,
                usuario_id: 'usr-admin-01',
                usuario_nombre: 'Rafael Administrador General'
            },
            {
                id: 'np-03',
                parcela_id: 'parc-02',
                contenido: 'Poda sanitaria de ramas bajas y tercera aplicación foliar de sulfato de zinc en nogales.',
                fecha_registro: '2026-08-19T10:30:00',
                usuario_id: 'usr-admin-01',
                usuario_nombre: 'Rafael Administrador General'
            }
        ],
        compras: [
            {
                id: 'comp-01',
                fecha_operacion: '2026-03-10T10:00:00',
                categoria_id: 1,
                categoria_nombre: 'Fertilizantes e Insumos',
                producto_concepto: 'Fertilizante Urea 46%',
                cantidad: 5,
                unidad_medida: 'Tonelada',
                precio_unitario: 9800,
                parcela_id: 'parc-01',
                monto_total: 49000,
                monto_pagado: 49000,
                saldo_pendiente: 0,
                estado_pago: 'LIQUIDADA',
                metodo_pago: 'TRANSFERENCIA',
                proveedor_acreedor: 'AgroInsumos del Norte S.A.',
                anotacion: 'Compra de primavera con descuento por pronto pago en bodega Delicias.',
                creado_por: 'usr-admin-01',
                registrado_por: 'Rafael Administrador General',
                eliminado: false
            },
            {
                id: 'comp-02',
                fecha_operacion: '2026-07-18T11:30:00',
                categoria_id: 1,
                categoria_nombre: 'Fertilizantes e Insumos',
                producto_concepto: 'Fertilizante Urea 46%',
                cantidad: 5,
                unidad_medida: 'Tonelada',
                precio_unitario: 10950,
                parcela_id: 'parc-03',
                monto_total: 54750,
                monto_pagado: 54750,
                saldo_pendiente: 0,
                estado_pago: 'LIQUIDADA',
                metodo_pago: 'TRANSFERENCIA',
                proveedor_acreedor: 'Fertilizantes Conchos',
                anotacion: 'Temporada alta de verano, incremento estacional de precio por tonelada.',
                creado_por: 'usr-admin-01',
                registrado_por: 'Rafael Administrador General',
                eliminado: false
            },
            {
                id: 'comp-03',
                fecha_operacion: `${hoy}T09:15:00`,
                categoria_id: 1,
                categoria_nombre: 'Fertilizantes e Insumos',
                producto_concepto: 'Fertilizante Urea 46%',
                cantidad: 4,
                unidad_medida: 'Tonelada',
                precio_unitario: 9400,
                parcela_id: 'parc-01',
                monto_total: 37600,
                monto_pagado: 17600,
                saldo_pendiente: 20000,
                estado_pago: 'PENDIENTE_DE_PAGO',
                metodo_pago: 'CREDITO_PARCIAL',
                proveedor_acreedor: 'AgroInsumos del Norte S.A.',
                anotacion: 'Se dejó anticipo de $17,600 y resto a 30 días. Mejor precio de temporada otoñal.',
                creado_por: 'usr-admin-01',
                registrado_por: 'Rafael Administrador General',
                eliminado: false
            },
            {
                id: 'comp-04',
                fecha_operacion: `${hoy}T10:45:00`,
                categoria_id: 2,
                categoria_nombre: 'Mantenimiento Hidráulico',
                producto_concepto: 'Válvulas de Compuerta 6 Pulgadas y Empaques',
                cantidad: 4,
                unidad_medida: 'Pieza',
                precio_unitario: 3200,
                parcela_id: 'parc-02',
                monto_total: 12800,
                monto_pagado: 5000,
                saldo_pendiente: 7800,
                estado_pago: 'PENDIENTE_DE_PAGO',
                metodo_pago: 'EFECTIVO',
                proveedor_acreedor: 'Hidráulica Agrícola Regional',
                anotacion: null,
                creado_por: 'usr-admin-01',
                registrado_por: 'Rafael Administrador General',
                eliminado: false
            }
        ],
        ventas: [
            {
                id: 'ven-01',
                fecha_operacion: '2026-04-20T12:00:00',
                producto: 'Alfalfa Achicalada (Paca)',
                parcela_origen_id: 'parc-01',
                tipo_metrica: 'UNIDADES',
                unidad_medida: 'Tonelada',
                cantidad: 10,
                precio_unitario: 3800,
                monto_total: 38000,
                monto_cobrado: 38000,
                saldo_pendiente: 0,
                estado_pago: 'LIQUIDADA',
                cliente: 'Establo Lechero Santa Rita',
                anotacion: 'Primer corte de primavera, entregada en patio del cliente.',
                creado_por: 'usr-admin-01',
                registrado_por: 'Rafael Administrador General',
                eliminado: false
            },
            {
                id: 'ven-02',
                fecha_operacion: '2026-08-12T14:20:00',
                producto: 'Alfalfa Achicalada (Paca)',
                parcela_origen_id: 'parc-01',
                tipo_metrica: 'UNIDADES',
                unidad_medida: 'Tonelada',
                cantidad: 12,
                precio_unitario: 4250,
                monto_total: 51000,
                monto_cobrado: 30000,
                saldo_pendiente: 21000,
                estado_pago: 'PENDIENTE_DE_PAGO',
                cliente: 'Forrajes y Ganadera Los Pinos',
                anotacion: 'Quedó pendiente liquidar $21,000 contra entrega de segundo viaje.',
                creado_por: 'usr-admin-01',
                registrado_por: 'Rafael Administrador General',
                eliminado: false
            },
            {
                id: 'ven-03',
                fecha_operacion: `${hoy}T11:10:00`,
                producto: 'Alfalfa Achicalada (Paca)',
                parcela_origen_id: 'parc-01',
                tipo_metrica: 'UNIDADES',
                unidad_medida: 'Tonelada',
                cantidad: 8,
                precio_unitario: 4600,
                monto_total: 36800,
                monto_cobrado: 16800,
                saldo_pendiente: 20000,
                estado_pago: 'PENDIENTE_DE_PAGO',
                cliente: 'Forrajes y Ganadera Los Pinos',
                anotacion: 'Precio de otoño por menor oferta regional. Cliente abonó $16,800 en transferencia.',
                creado_por: 'usr-admin-01',
                registrado_por: 'Rafael Administrador General',
                eliminado: false
            },
            {
                id: 'ven-04',
                fecha_operacion: `${hoy}T13:05:00`,
                producto: 'Nuez Pecana Seleccionada',
                parcela_origen_id: 'parc-02',
                tipo_metrica: 'PESO',
                unidad_medida: 'Kilogramo',
                cantidad: 500,
                precio_unitario: 95,
                monto_total: 47500,
                monto_cobrado: 27500,
                saldo_pendiente: 20000,
                estado_pago: 'PENDIENTE_DE_PAGO',
                cliente: 'Comercializadora Nogalera del Norte',
                anotacion: null,
                creado_por: 'usr-admin-01',
                registrado_por: 'Rafael Administrador General',
                eliminado: false
            }
        ],
        abonos: [
            {
                id: 'abo-01',
                fecha_abono: `${hoy}T12:30:00`,
                tipo_flujo: 'INGRESO_VENTA',
                egreso_id: null,
                venta_id: 'ven-02',
                monto: 5000,
                metodo_pago: 'EFECTIVO',
                anotacion: 'Abono parcial en efectivo recibido en oficina',
                creado_por: 'usr-admin-01',
                registrado_por: 'Rafael Administrador General'
            }
        ],
        actividades: [
            {
                id: 'act-01',
                tipo_actividad: 'RIEGO',
                descripcion: 'Apertura de conducción principal y riego por compuertas en tabla 1 y 2 de Alfalfa.',
                parcela_id: 'parc-01',
                parcela_nombre: 'Parcela Norte - El Álamo',
                trabajador_id: 'usr-trab-01',
                trabajador_nombre: 'Juan Pérez (Riego y Campo)',
                fecha: hoy,
                hora: '07:30',
                fecha_hora: `${hoy}T07:30:00`,
                creada_offline: false,
                estado_sincronizacion: 'SINCRONIZADA'
            },
            {
                id: 'act-02',
                tipo_actividad: 'FERTILIZACION',
                descripcion: 'Aplicación de fertilizante granulado en banda sobre surcos de maíz forrajero.',
                parcela_id: 'parc-03',
                parcela_nombre: 'Parcela Sur - San Isidro',
                trabajador_id: 'usr-trab-02',
                trabajador_nombre: 'Miguel Hernández (Operador Agrícola)',
                fecha: hoy,
                hora: '09:45',
                fecha_hora: `${hoy}T09:45:00`,
                creada_offline: false,
                estado_sincronizacion: 'SINCRONIZADA'
            },
            {
                id: 'act-03',
                tipo_actividad: 'MANTENIMIENTO',
                descripcion: 'Revisión de presión en cabezal de Pozo Norte y engrasado de válvulas.',
                parcela_id: 'parc-02',
                parcela_nombre: 'Parcela Central - Las Nogaleras',
                trabajador_id: 'usr-trab-01',
                trabajador_nombre: 'Juan Pérez (Riego y Campo)',
                fecha: hoy,
                hora: '11:20',
                fecha_hora: `${hoy}T11:20:00`,
                creada_offline: true,
                estado_sincronizacion: 'SINCRONIZADA'
            }
        ],
        notificaciones: [
            {
                id: 'not-01',
                tipo: 'CAMBIO_LLAVE',
                titulo: 'Cambio en estado de llave: VAL-Principal-A',
                mensaje: 'Juan Pérez (Riego y Campo) cambió la válvula VAL-Principal-A de ABIERTA a CERRADA.',
                fecha_hora: `${hoy}T11:15:00`,
                leida: false,
                referencia_id: 'val-1'
            },
            {
                id: 'not-02',
                tipo: 'DEUDA_CLIENTE',
                titulo: 'Alerta de Adeudo: Forrajes y Ganadera Los Pinos (2 adeudos)',
                mensaje: 'El cliente Forrajes y Ganadera Los Pinos tiene 2 ventas pendientes de pago por un importe total de $41,000.00.',
                fecha_hora: `${hoy}T11:12:00`,
                leida: false,
                referencia_id: 'Forrajes y Ganadera Los Pinos',
                datos_extra: {
                    cliente: 'Forrajes y Ganadera Los Pinos',
                    numero_adeudos: 2,
                    importe_pendiente: 41000
                }
            },
            {
                id: 'not-03',
                tipo: 'DEUDA_CLIENTE',
                titulo: 'Alerta de Adeudo: Comercializadora Nogalera del Norte (1 adeudo)',
                mensaje: 'El cliente Comercializadora Nogalera del Norte tiene 1 venta pendiente de pago por un importe total de $20,000.00.',
                fecha_hora: `${hoy}T13:06:00`,
                leida: false,
                referencia_id: 'Comercializadora Nogalera del Norte',
                datos_extra: {
                    cliente: 'Comercializadora Nogalera del Norte',
                    numero_adeudos: 1,
                    importe_pendiente: 20000
                }
            },
            {
                id: 'not-04',
                tipo: 'REPORTE_DIARIO',
                titulo: `Reporte Diario de Actividades Disponible (${hoy})`,
                mensaje: `Se ha generado automáticamente el corte de actividades del día ${hoy} con 3 actividades registradas.`,
                fecha_hora: `${hoy}T18:00:00`,
                leida: false,
                referencia_id: hoy
            }
        ],
        configuracion: {
            hora_corte_reporte_diario: '18:00',
            ultimo_reporte_generado_fecha: hoy
        }
    };
}
class LocalStore {
    state;
    constructor() {
        this.state = this.load();
    }
    load() {
        try {
            if (!fs_1.default.existsSync(DATA_DIR)) {
                fs_1.default.mkdirSync(DATA_DIR, { recursive: true });
            }
            if (fs_1.default.existsSync(DATA_FILE)) {
                const raw = fs_1.default.readFileSync(DATA_FILE, 'utf-8');
                const parsed = JSON.parse(raw);
                const seed = createInitialSeed();
                return {
                    ...seed,
                    ...parsed,
                    configuracion: {
                        ...seed.configuracion,
                        ...(parsed.configuracion || {})
                    }
                };
            }
        }
        catch (e) {
            console.error('Error leyendo archivo de datos local, iniciando con seed:', e);
        }
        const initial = createInitialSeed();
        this.saveState(initial);
        return initial;
    }
    saveState(stateToSave = this.state) {
        try {
            if (!fs_1.default.existsSync(DATA_DIR)) {
                fs_1.default.mkdirSync(DATA_DIR, { recursive: true });
            }
            fs_1.default.writeFileSync(DATA_FILE, JSON.stringify(stateToSave, null, 2), 'utf-8');
        }
        catch (e) {
            console.error('Error guardando estado en disco:', e);
        }
    }
    getState() {
        return this.state;
    }
    actualizarDesdePostgres(datos) {
        this.state = {
            ...this.state,
            ...datos
        };
        this.saveState(this.state);
    }
    commit() {
        this.recalcularNotificacionesDeudas();
        this.saveState(this.state);
        (0, postgresSync_1.sincronizarEstadoAPostgres)(this.state).catch(err => {
            console.error('Error al sincronizar con PostgreSQL:', err.message);
        });
    }
    /**
     * HU-7: Mantiene sincronizadas las notificaciones de clientes con 1 o más deudas pendientes
     * y elimina/cierra las de clientes que ya liquidaron todas sus deudas.
     */
    recalcularNotificacionesDeudas() {
        const deudasPorCliente = new Map();
        for (const v of this.state.ventas) {
            if (v.eliminado)
                continue;
            const total = Number(v.monto_total ?? (v.cantidad * v.precio_unitario));
            const cobrado = Number(v.monto_cobrado ?? 0);
            const saldo = Math.max(0, Number((total - cobrado).toFixed(2)));
            v.monto_total = total;
            v.saldo_pendiente = saldo;
            v.estado_pago = saldo <= 0.009 ? 'LIQUIDADA' : 'PENDIENTE_DE_PAGO';
            if (saldo > 0.009) {
                const cli = (v.cliente || 'Cliente General').trim();
                const actual = deudasPorCliente.get(cli) || { numero_adeudos: 0, importe_pendiente: 0 };
                actual.numero_adeudos += 1;
                actual.importe_pendiente = Number((actual.importe_pendiente + saldo).toFixed(2));
                deudasPorCliente.set(cli, actual);
            }
        }
        // También recalcular saldos de compras (HU-8)
        for (const c of this.state.compras) {
            if (c.eliminado)
                continue;
            const total = Number(c.monto_total ?? 0);
            const pagado = Number(c.monto_pagado ?? 0);
            const saldo = Math.max(0, Number((total - pagado).toFixed(2)));
            c.saldo_pendiente = saldo;
            c.estado_pago = saldo <= 0.009 ? 'LIQUIDADA' : 'PENDIENTE_DE_PAGO';
        }
        // Quitar notificaciones de DEUDA_CLIENTE cuyos clientes ya liquidaron todo
        this.state.notificaciones = this.state.notificaciones.filter(n => {
            if (n.tipo !== 'DEUDA_CLIENTE')
                return true;
            const clienteRef = n.referencia_id || n.datos_extra?.cliente;
            return clienteRef && deudasPorCliente.has(clienteRef);
        });
        // Actualizar o crear notificaciones para cada cliente con deuda activa
        for (const [cliente, info] of deudasPorCliente.entries()) {
            const existente = this.state.notificaciones.find(n => n.tipo === 'DEUDA_CLIENTE' && (n.referencia_id === cliente || n.datos_extra?.cliente === cliente));
            const plural = info.numero_adeudos === 1 ? '1 venta pendiente' : `${info.numero_adeudos} ventas pendientes`;
            const titulo = `Cliente con adeudo: ${cliente} (${info.numero_adeudos} ${info.numero_adeudos === 1 ? 'deuda' : 'deudas'})`;
            const mensaje = `El cliente ${cliente} registra ${plural} de pago por un importe pendiente total de $${info.importe_pendiente.toLocaleString('es-MX', { minimumFractionDigits: 2 })}.`;
            if (existente) {
                existente.titulo = titulo;
                existente.mensaje = mensaje;
                existente.datos_extra = {
                    cliente,
                    numero_adeudos: info.numero_adeudos,
                    importe_pendiente: info.importe_pendiente
                };
            }
            else {
                this.state.notificaciones.unshift({
                    id: `not-deuda-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
                    tipo: 'DEUDA_CLIENTE',
                    titulo,
                    mensaje,
                    fecha_hora: new Date().toISOString(),
                    leida: false,
                    referencia_id: cliente,
                    datos_extra: {
                        cliente,
                        numero_adeudos: info.numero_adeudos,
                        importe_pendiente: info.importe_pendiente
                    }
                });
            }
        }
    }
}
exports.store = new LocalStore();
//# sourceMappingURL=store.js.map