"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.inicializarEsquemaPostgres = inicializarEsquemaPostgres;
exports.cargarEstadoDesdePostgres = cargarEstadoDesdePostgres;
exports.sincronizarEstadoAPostgres = sincronizarEstadoAPostgres;
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const db_1 = require("../config/db");
/**
 * Inicializa las tablas y tipos en PostgreSQL leyendo schema.sql
 */
async function inicializarEsquemaPostgres() {
    try {
        const schemaPath = path_1.default.resolve(__dirname, '../../schema.sql');
        if (!fs_1.default.existsSync(schemaPath)) {
            console.warn('⚠️ No se encontró schema.sql en:', schemaPath);
            return false;
        }
        const sql = fs_1.default.readFileSync(schemaPath, 'utf-8');
        await db_1.pool.query(sql);
        // Semillas requeridas por llaves foráneas
        await db_1.pool.query(`
      INSERT INTO mapas_fondo (id, nombre, imagen_url, activo)
      VALUES ('mapa-principal-01', 'Mapa Principal Rancho La Aldea', '/fototierras.jpg', true)
      ON CONFLICT (id) DO NOTHING;

      INSERT INTO categorias_egreso (id, nombre) VALUES
        (1, 'Fertilizantes e Insumos'),
        (2, 'Mantenimiento Hidráulico'),
        (3, 'Semillas y Almácigos'),
        (4, 'Combustible y Maquinaria')
      ON CONFLICT (id) DO NOTHING;
    `);
        console.log(' Esquema y tablas de PostgreSQL verificados/inicializados correctamente.');
        return true;
    }
    catch (error) {
        console.error(' Error al inicializar esquema en PostgreSQL:', error.message);
        return false;
    }
}
/**
 * Carga los datos almacenados en PostgreSQL hacia el estado en memoria si existen
 */
async function cargarEstadoDesdePostgres() {
    try {
        // Verificar si la tabla usuarios existe y tiene registros
        const testRes = await db_1.pool.query(`SELECT COUNT(*)::int as count FROM usuarios;`);
        const count = testRes.rows[0]?.count || 0;
        if (count === 0) {
            // Base de datos vacía, devolver null para sembrar desde JSON
            return null;
        }
        console.log(`Cargando datos existentes desde PostgreSQL (${count} usuarios detectados)...`);
        const [usrRes, nodosRes, tubRes, histRiegoRes, parcRes, cultRes, notasRes, egrRes, ventRes, aboRes, actRes, notRes] = await Promise.all([
            db_1.pool.query(`SELECT * FROM usuarios ORDER BY fecha_creacion ASC;`),
            db_1.pool.query(`SELECT * FROM nodos_red;`),
            db_1.pool.query(`SELECT * FROM tuberias_conexiones;`),
            db_1.pool.query(`SELECT * FROM historial_riego ORDER BY fecha_hora ASC;`),
            db_1.pool.query(`SELECT * FROM parcelas;`),
            db_1.pool.query(`SELECT * FROM cultivos_parcela;`),
            db_1.pool.query(`SELECT * FROM notas_parcela ORDER BY fecha_registro ASC;`),
            db_1.pool.query(`SELECT * FROM egresos WHERE eliminado = false ORDER BY fecha_operacion ASC;`),
            db_1.pool.query(`SELECT * FROM ventas WHERE eliminado = false ORDER BY fecha_operacion ASC;`),
            db_1.pool.query(`SELECT * FROM abonos ORDER BY fecha_abono ASC;`),
            db_1.pool.query(`SELECT * FROM actividades ORDER BY fecha_hora ASC;`),
            db_1.pool.query(`SELECT * FROM notificaciones ORDER BY fecha_hora DESC;`)
        ]);
        const state = {
            usuarios: usrRes.rows.map(r => ({
                id: r.id,
                nombre_completo: r.nombre_completo,
                username: r.username,
                password: r.password,
                rol: r.rol,
                telefono: r.telefono || '',
                activo: Boolean(r.activo),
                fecha_creacion: r.fecha_creacion ? new Date(r.fecha_creacion).toISOString() : new Date().toISOString()
            })),
            nodos: nodosRes.rows.map(r => ({
                id: r.id,
                codigoEtiqueta: r.codigo_etiqueta,
                tipo: r.tipo,
                posXPorcentaje: Number(r.pos_x_porcentaje),
                posYPorcentaje: Number(r.pos_y_porcentaje),
                estadoOperativo: r.estado_operativo,
                estadoValvula: r.estado_valvula
            })),
            tuberias: tubRes.rows.map(r => ({
                id: r.id,
                nodoAId: r.nodo_a_id,
                nodoBId: r.nodo_b_id,
                operativa: Boolean(r.operativa),
                puntosControl: r.puntos_control_json || []
            })),
            historial_riego: histRiegoRes.rows.map(r => ({
                id: r.id,
                nodo_id: r.nodo_id,
                codigo_etiqueta: r.codigo_etiqueta,
                estado_anterior: r.estado_anterior,
                estado_nuevo: r.estado_nuevo,
                usuario_id: r.usuario_id,
                usuario_nombre: r.usuario_nombre,
                fecha_hora: r.fecha_hora ? new Date(r.fecha_hora).toISOString() : new Date().toISOString(),
                sincronizado_offline: Boolean(r.sincronizado_offline),
                motivo: r.motivo
            })),
            parcelas: parcRes.rows.map(r => ({
                id: r.id,
                codigo: r.codigo,
                nombre: r.nombre,
                superficie_ha: Number(r.superficie_ha),
                ubicacion: r.ubicacion || '',
                sector_riego_id: r.sector_riego_id
            })),
            cultivos_parcela: cultRes.rows.map(r => ({
                id: r.id,
                parcela_id: r.parcela_id,
                nombre_cultivo: r.nombre_cultivo,
                variedad: r.variedad || '',
                fecha_inicio: r.fecha_inicio ? new Date(r.fecha_inicio).toISOString().split('T')[0] : '',
                fecha_fin: r.fecha_fin ? new Date(r.fecha_fin).toISOString().split('T')[0] : null,
                datos_ciclo: r.datos_ciclo,
                estado_ciclo: r.estado_ciclo,
                activo: Boolean(r.activo),
                registrado_por: r.registrado_por || ''
            })),
            notas_parcela: notasRes.rows.map(r => ({
                id: r.id,
                parcela_id: r.parcela_id,
                contenido: r.contenido,
                fecha_registro: r.fecha_registro ? new Date(r.fecha_registro).toISOString() : new Date().toISOString(),
                usuario_id: r.usuario_id,
                usuario_nombre: r.usuario_nombre
            })),
            compras: egrRes.rows.map(r => ({
                id: r.id,
                fecha_operacion: r.fecha_operacion ? new Date(r.fecha_operacion).toISOString() : new Date().toISOString(),
                categoria_id: Number(r.categoria_id),
                categoria_nombre: r.categoria_nombre || 'General',
                producto_concepto: r.producto_concepto,
                cantidad: Number(r.cantidad),
                unidad_medida: r.unidad_medida,
                precio_unitario: Number(r.precio_unitario),
                parcela_id: r.parcela_id,
                monto_total: Number(r.monto_total),
                monto_pagado: Number(r.monto_pagado),
                saldo_pendiente: Number(r.saldo_pendiente),
                estado_pago: Number(r.saldo_pendiente) <= 0.009 ? 'LIQUIDADA' : 'PENDIENTE_DE_PAGO',
                metodo_pago: r.metodo_pago,
                proveedor_acreedor: r.proveedor_acreedor || '',
                anotacion: r.anotacion,
                creado_por: r.creado_por,
                registrado_por: r.registrado_por || '',
                eliminado: Boolean(r.eliminado)
            })),
            ventas: ventRes.rows.map(r => ({
                id: r.id,
                fecha_operacion: r.fecha_operacion ? new Date(r.fecha_operacion).toISOString() : new Date().toISOString(),
                producto: r.producto,
                parcela_origen_id: r.parcela_origen_id,
                tipo_metrica: r.tipo_metrica,
                unidad_medida: r.unidad_medida,
                cantidad: Number(r.cantidad),
                precio_unitario: Number(r.precio_unitario),
                monto_total: Number(r.monto_total),
                monto_cobrado: Number(r.monto_cobrado),
                saldo_pendiente: Number(r.saldo_pendiente),
                estado_pago: Number(r.saldo_pendiente) <= 0.009 ? 'LIQUIDADA' : 'PENDIENTE_DE_PAGO',
                cliente: r.cliente,
                anotacion: r.anotacion,
                creado_por: r.creado_por,
                registrado_por: r.registrado_por || '',
                eliminado: Boolean(r.eliminado)
            })),
            abonos: aboRes.rows.map(r => ({
                id: r.id,
                fecha_abono: r.fecha_abono ? new Date(r.fecha_abono).toISOString() : new Date().toISOString(),
                tipo_flujo: r.tipo_flujo,
                egreso_id: r.egreso_id,
                venta_id: r.venta_id,
                monto: Number(r.monto),
                metodo_pago: r.metodo_pago,
                anotacion: r.anotacion,
                creado_por: r.creado_por,
                registrado_por: r.registrado_por || ''
            })),
            actividades: actRes.rows.map(r => ({
                id: r.id,
                tipo_actividad: r.tipo_actividad,
                descripcion: r.descripcion,
                parcela_id: r.parcela_id,
                parcela_nombre: r.parcela_nombre,
                trabajador_id: r.trabajador_id,
                trabajador_nombre: r.trabajador_nombre,
                fecha: r.fecha ? new Date(r.fecha).toISOString().split('T')[0] : '',
                hora: String(r.hora || '').substring(0, 5),
                fecha_hora: r.fecha_hora ? new Date(r.fecha_hora).toISOString() : new Date().toISOString(),
                creada_offline: Boolean(r.creada_offline),
                estado_sincronizacion: r.estado_sincronizacion
            })),
            notificaciones: notRes.rows.map(r => ({
                id: r.id,
                tipo: r.tipo,
                titulo: r.titulo,
                mensaje: r.mensaje,
                fecha_hora: r.fecha_hora ? new Date(r.fecha_hora).toISOString() : new Date().toISOString(),
                leida: Boolean(r.leida),
                referencia_id: r.referencia_id,
                datos_extra: r.datos_extra_json
            }))
        };
        return state;
    }
    catch (error) {
        console.error('Error al cargar datos desde PostgreSQL:', error.message);
        return null;
    }
}
/**
 * Guarda o actualiza un estado completo en PostgreSQL
 */
async function sincronizarEstadoAPostgres(state) {
    const client = await db_1.pool.connect();
    try {
        await client.query('BEGIN');
        // 1. Usuarios
        for (const u of state.usuarios) {
            await client.query(`
        INSERT INTO usuarios (id, nombre_completo, username, password, rol, telefono, activo, fecha_creacion)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        ON CONFLICT (id) DO UPDATE SET
          nombre_completo = EXCLUDED.nombre_completo,
          username = EXCLUDED.username,
          password = EXCLUDED.password,
          rol = EXCLUDED.rol,
          telefono = EXCLUDED.telefono,
          activo = EXCLUDED.activo;
      `, [u.id, u.nombre_completo, u.username, u.password || '123', u.rol, u.telefono, u.activo, u.fecha_creacion || new Date().toISOString()]);
        }
        // 2. Nodos de Red
        for (const n of state.nodos) {
            await client.query(`
        INSERT INTO nodos_red (id, mapa_id, codigo_etiqueta, tipo, pos_x_porcentaje, pos_y_porcentaje, estado_operativo, estado_valvula)
        VALUES ($1, 'mapa-principal-01', $2, $3, $4, $5, $6, $7)
        ON CONFLICT (id) DO UPDATE SET
          codigo_etiqueta = EXCLUDED.codigo_etiqueta,
          tipo = EXCLUDED.tipo,
          pos_x_porcentaje = EXCLUDED.pos_x_porcentaje,
          pos_y_porcentaje = EXCLUDED.pos_y_porcentaje,
          estado_operativo = EXCLUDED.estado_operativo,
          estado_valvula = EXCLUDED.estado_valvula;
      `, [n.id, n.codigoEtiqueta, n.tipo, n.posXPorcentaje, n.posYPorcentaje, n.estadoOperativo, n.estadoValvula]);
        }
        // 3. Tuberías
        for (const t of state.tuberias) {
            await client.query(`
        INSERT INTO tuberias_conexiones (id, mapa_id, nodo_a_id, nodo_b_id, operativa, puntos_control_json)
        VALUES ($1, 'mapa-principal-01', $2, $3, $4, $5)
        ON CONFLICT (id) DO UPDATE SET
          nodo_a_id = EXCLUDED.nodo_a_id,
          nodo_b_id = EXCLUDED.nodo_b_id,
          operativa = EXCLUDED.operativa,
          puntos_control_json = EXCLUDED.puntos_control_json;
      `, [t.id, t.nodoAId, t.nodoBId, t.operativa, JSON.stringify(t.puntosControl || [])]);
        }
        // 4. Historial de Riego
        for (const h of state.historial_riego) {
            await client.query(`
        INSERT INTO historial_riego (id, nodo_id, codigo_etiqueta, estado_anterior, estado_nuevo, usuario_id, usuario_nombre, fecha_hora, sincronizado_offline, motivo)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        ON CONFLICT (id) DO UPDATE SET
          estado_anterior = EXCLUDED.estado_anterior,
          estado_nuevo = EXCLUDED.estado_nuevo,
          fecha_hora = EXCLUDED.fecha_hora,
          sincronizado_offline = EXCLUDED.sincronizado_offline,
          motivo = EXCLUDED.motivo;
      `, [h.id, h.nodo_id, h.codigo_etiqueta, h.estado_anterior, h.estado_nuevo, h.usuario_id, h.usuario_nombre, h.fecha_hora, h.sincronizado_offline, h.motivo || null]);
        }
        // 5. Parcelas
        for (const p of state.parcelas) {
            await client.query(`
        INSERT INTO parcelas (id, codigo, nombre, superficie_ha, ubicacion, sector_riego_id)
        VALUES ($1, $2, $3, $4, $5, $6)
        ON CONFLICT (id) DO UPDATE SET
          codigo = EXCLUDED.codigo,
          nombre = EXCLUDED.nombre,
          superficie_ha = EXCLUDED.superficie_ha,
          ubicacion = EXCLUDED.ubicacion,
          sector_riego_id = EXCLUDED.sector_riego_id;
      `, [p.id, p.codigo, p.nombre, p.superficie_ha, p.ubicacion, p.sector_riego_id || null]);
        }
        // 6. Cultivos de Parcela
        for (const c of state.cultivos_parcela) {
            await client.query(`
        INSERT INTO cultivos_parcela (id, parcela_id, nombre_cultivo, variedad, fecha_inicio, fecha_fin, datos_ciclo, estado_ciclo, activo, registrado_por)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        ON CONFLICT (id) DO UPDATE SET
          nombre_cultivo = EXCLUDED.nombre_cultivo,
          variedad = EXCLUDED.variedad,
          fecha_inicio = EXCLUDED.fecha_inicio,
          fecha_fin = EXCLUDED.fecha_fin,
          datos_ciclo = EXCLUDED.datos_ciclo,
          estado_ciclo = EXCLUDED.estado_ciclo,
          activo = EXCLUDED.activo,
          registrado_por = EXCLUDED.registrado_por;
      `, [c.id, c.parcela_id, c.nombre_cultivo, c.variedad, c.fecha_inicio, c.fecha_fin || null, c.datos_ciclo, c.estado_ciclo, c.activo, c.registrado_por]);
        }
        // 7. Notas de Parcela
        for (const np of state.notas_parcela) {
            await client.query(`
        INSERT INTO notas_parcela (id, parcela_id, contenido, fecha_registro, usuario_id, usuario_nombre)
        VALUES ($1, $2, $3, $4, $5, $6)
        ON CONFLICT (id) DO UPDATE SET
          contenido = EXCLUDED.contenido,
          fecha_registro = EXCLUDED.fecha_registro,
          usuario_id = EXCLUDED.usuario_id,
          usuario_nombre = EXCLUDED.usuario_nombre;
      `, [np.id, np.parcela_id, np.contenido, np.fecha_registro, np.usuario_id, np.usuario_nombre]);
        }
        // 8. Egresos (Compras)
        for (const e of state.compras) {
            await client.query(`
        INSERT INTO egresos (id, fecha_operacion, categoria_id, categoria_nombre, producto_concepto, cantidad, unidad_medida, precio_unitario, parcela_id, monto_total, monto_pagado, metodo_pago, proveedor_acreedor, anotacion, creado_por, registrado_por, eliminado)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)
        ON CONFLICT (id) DO UPDATE SET
          categoria_id = EXCLUDED.categoria_id,
          categoria_nombre = EXCLUDED.categoria_nombre,
          producto_concepto = EXCLUDED.producto_concepto,
          cantidad = EXCLUDED.cantidad,
          unidad_medida = EXCLUDED.unidad_medida,
          precio_unitario = EXCLUDED.precio_unitario,
          parcela_id = EXCLUDED.parcela_id,
          monto_total = EXCLUDED.monto_total,
          monto_pagado = EXCLUDED.monto_pagado,
          metodo_pago = EXCLUDED.metodo_pago,
          proveedor_acreedor = EXCLUDED.proveedor_acreedor,
          anotacion = EXCLUDED.anotacion,
          registrado_por = EXCLUDED.registrado_por,
          eliminado = EXCLUDED.eliminado;
      `, [e.id, e.fecha_operacion, e.categoria_id || 1, e.categoria_nombre, e.producto_concepto, e.cantidad, e.unidad_medida, e.precio_unitario, e.parcela_id || null, e.monto_total, e.monto_pagado, e.metodo_pago, e.proveedor_acreedor, e.anotacion || null, e.creado_por || 'usr-admin-01', e.registrado_por, e.eliminado]);
        }
        // 9. Ventas
        for (const v of state.ventas) {
            await client.query(`
        INSERT INTO ventas (id, fecha_operacion, producto, parcela_origen_id, tipo_metrica, unidad_medida, cantidad, precio_unitario, monto_total, monto_cobrado, cliente, anotacion, creado_por, registrado_por, eliminado)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
        ON CONFLICT (id) DO UPDATE SET
          producto = EXCLUDED.producto,
          parcela_origen_id = EXCLUDED.parcela_origen_id,
          tipo_metrica = EXCLUDED.tipo_metrica,
          unidad_medida = EXCLUDED.unidad_medida,
          cantidad = EXCLUDED.cantidad,
          precio_unitario = EXCLUDED.precio_unitario,
          monto_total = EXCLUDED.monto_total,
          monto_cobrado = EXCLUDED.monto_cobrado,
          cliente = EXCLUDED.cliente,
          anotacion = EXCLUDED.anotacion,
          registrado_por = EXCLUDED.registrado_por,
          eliminado = EXCLUDED.eliminado;
      `, [v.id, v.fecha_operacion, v.producto, v.parcela_origen_id || null, v.tipo_metrica, v.unidad_medida, v.cantidad, v.precio_unitario, v.monto_total, v.monto_cobrado, v.cliente, v.anotacion || null, v.creado_por || 'usr-admin-01', v.registrado_por, v.eliminado]);
        }
        // 10. Abonos
        for (const a of state.abonos) {
            await client.query(`
        INSERT INTO abonos (id, fecha_abono, tipo_flujo, egreso_id, venta_id, monto, metodo_pago, anotacion, creado_por, registrado_por)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        ON CONFLICT (id) DO UPDATE SET
          monto = EXCLUDED.monto,
          metodo_pago = EXCLUDED.metodo_pago,
          anotacion = EXCLUDED.anotacion;
      `, [a.id, a.fecha_abono, a.tipo_flujo, a.egreso_id || null, a.venta_id || null, a.monto, a.metodo_pago, a.anotacion || null, a.creado_por || 'usr-admin-01', a.registrado_por]);
        }
        // 11. Actividades
        for (const act of state.actividades) {
            await client.query(`
        INSERT INTO actividades (id, tipo_actividad, descripcion, parcela_id, parcela_nombre, trabajador_id, trabajador_nombre, fecha, hora, fecha_hora, creada_offline, estado_sincronizacion)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
        ON CONFLICT (id) DO UPDATE SET
          tipo_actividad = EXCLUDED.tipo_actividad,
          descripcion = EXCLUDED.descripcion,
          parcela_id = EXCLUDED.parcela_id,
          parcela_nombre = EXCLUDED.parcela_nombre,
          trabajador_nombre = EXCLUDED.trabajador_nombre,
          fecha = EXCLUDED.fecha,
          hora = EXCLUDED.hora,
          fecha_hora = EXCLUDED.fecha_hora,
          creada_offline = EXCLUDED.creada_offline,
          estado_sincronizacion = EXCLUDED.estado_sincronizacion;
      `, [act.id, act.tipo_actividad, act.descripcion, act.parcela_id || null, act.parcela_nombre || null, act.trabajador_id, act.trabajador_nombre, act.fecha, act.hora, act.fecha_hora, act.creada_offline, act.estado_sincronizacion]);
        }
        // 12. Notificaciones
        for (const notif of state.notificaciones) {
            await client.query(`
        INSERT INTO notificaciones (id, tipo, titulo, mensaje, fecha_hora, leida, referencia_id, datos_extra_json)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        ON CONFLICT (id) DO UPDATE SET
          titulo = EXCLUDED.titulo,
          mensaje = EXCLUDED.mensaje,
          leida = EXCLUDED.leida,
          datos_extra_json = EXCLUDED.datos_extra_json;
      `, [notif.id, notif.tipo, notif.titulo, notif.mensaje, notif.fecha_hora, notif.leida, notif.referencia_id || null, JSON.stringify(notif.datos_extra || null)]);
        }
        await client.query('COMMIT');
    }
    catch (err) {
        await client.query('ROLLBACK');
        console.error(' Error al sincronizar con PostgreSQL:', err.message);
    }
    finally {
        client.release();
    }
}
//# sourceMappingURL=postgresSync.js.map