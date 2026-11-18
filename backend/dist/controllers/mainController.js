"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.marcarTodasNotificacionesLeidas = exports.marcarNotificacionLeida = exports.listarNotificaciones = exports.agregarNotaParcela = exports.registrarCultivoParcela = exports.crearParcela = exports.listarParcelas = exports.configurarYGenerarReporteDiario = exports.obtenerReporteDiarioActividades = exports.sincronizarActividadesOffline = exports.registrarActividad = exports.listarActividades = exports.compararPreciosProducto = exports.consultarTransacciones = exports.registrarAbono = exports.listarDeudasClientes = exports.actualizarNotaVenta = exports.crearVenta = exports.listarVentas = exports.actualizarNotaCompra = exports.crearEgreso = exports.listarEgresos = exports.obtenerRutaAgua = exports.listarHistorialRiego = exports.sincronizarCambiosValvulasOffline = exports.cambiarEstadoValvula = exports.guardarRedHidraulica = exports.obtenerRedHidraulica = exports.actualizarEstadoUsuario = exports.loginUsuario = exports.crearUsuario = exports.listarUsuarios = void 0;
exports.validarConectividadRed = validarConectividadRed;
const store_1 = require("../config/store");
const waterRouting_1 = require("../services/waterRouting");
const crypto_1 = __importDefault(require("crypto"));
function generarId(prefix = 'id') {
    return `${prefix}-${crypto_1.default.randomUUID().substring(0, 8)}`;
}
// =========================================================================
// HU-1: USUARIOS Y ROLES (TRABAJADOR / ADMINISTRADOR) + ACCESO POR ROL
// =========================================================================
const listarUsuarios = async (_req, res) => {
    const { usuarios } = store_1.store.getState();
    const sinPassword = usuarios.map(({ password, ...u }) => u);
    res.json(sinPassword);
};
exports.listarUsuarios = listarUsuarios;
const crearUsuario = async (req, res) => {
    const { nombre_completo, username, password, rol, telefono } = req.body;
    // Criterio de aceptación HU-1: Validar campos obligatorios e indicar cuáles faltan
    const camposFaltantes = [];
    if (!nombre_completo || !String(nombre_completo).trim())
        camposFaltantes.push('Nombre Completo');
    if (!username || !String(username).trim())
        camposFaltantes.push('Nombre de Usuario');
    if (!password || !String(password).trim())
        camposFaltantes.push('Contraseña');
    if (!rol || !['ADMINISTRADOR', 'TRABAJADOR'].includes(rol))
        camposFaltantes.push('Rol de Usuario');
    if (camposFaltantes.length > 0) {
        res.status(400).json({
            error: `Debe completar los campos obligatorios: ${camposFaltantes.join(', ')}`,
            camposFaltantes
        });
        return;
    }
    const state = store_1.store.getState();
    const existe = state.usuarios.some(u => u.username.toLowerCase() === String(username).trim().toLowerCase());
    if (existe) {
        res.status(400).json({
            error: `El nombre de usuario "${username}" ya está registrado en el sistema.`,
            camposFaltantes: ['Nombre de Usuario (duplicado)']
        });
        return;
    }
    const nuevoUsuario = {
        id: generarId('usr'),
        nombre_completo: String(nombre_completo).trim(),
        username: String(username).trim(),
        password: String(password).trim(),
        rol: rol,
        telefono: telefono ? String(telefono).trim() : '',
        activo: true,
        fecha_creacion: new Date().toISOString()
    };
    state.usuarios.push(nuevoUsuario);
    store_1.store.commit();
    const { password: _, ...usuarioPublico } = nuevoUsuario;
    res.status(201).json({
        mensaje: 'Usuario registrado exitosamente con su rol asignado',
        usuario: usuarioPublico
    });
};
exports.crearUsuario = crearUsuario;
const loginUsuario = async (req, res) => {
    const { username, password, usuario_id } = req.body;
    const state = store_1.store.getState();
    let usuario = usuario_id
        ? state.usuarios.find(u => u.id === usuario_id && u.activo)
        : state.usuarios.find(u => u.username.toLowerCase() === String(username || '').trim().toLowerCase() &&
            u.password === String(password || '').trim() &&
            u.activo);
    if (!usuario) {
        res.status(401).json({ error: 'Credenciales inválidas o usuario inactivo.' });
        return;
    }
    const modulosPermitidos = usuario.rol === 'ADMINISTRADOR'
        ? ['MAPA_RIEGO', 'ACTIVIDADES', 'PARCELAS', 'COMPRAS', 'VENTAS_DEUDAS', 'TRANSACCIONES', 'PRECIOS', 'USUARIOS', 'NOTIFICACIONES']
        : ['MAPA_RIEGO', 'ACTIVIDADES'];
    const { password: _, ...usuarioSinPass } = usuario;
    res.json({
        usuario: usuarioSinPass,
        modulosPermitidos
    });
};
exports.loginUsuario = loginUsuario;
const actualizarEstadoUsuario = async (req, res) => {
    const { id } = req.params;
    const { activo, rol, nombre_completo, telefono } = req.body;
    const state = store_1.store.getState();
    const usr = state.usuarios.find(u => u.id === id);
    if (!usr) {
        res.status(404).json({ error: 'Usuario no encontrado' });
        return;
    }
    if (typeof activo === 'boolean')
        usr.activo = activo;
    if (rol && ['ADMINISTRADOR', 'TRABAJADOR'].includes(rol))
        usr.rol = rol;
    if (nombre_completo)
        usr.nombre_completo = String(nombre_completo).trim();
    if (typeof telefono === 'string')
        usr.telefono = telefono.trim();
    store_1.store.commit();
    const { password: _, ...usuarioSinPass } = usr;
    res.json({ mensaje: 'Usuario actualizado', usuario: usuarioSinPass });
};
exports.actualizarEstadoUsuario = actualizarEstadoUsuario;
// =========================================================================
// HU-2, HU-3, HU-4: MAPA DE INFRAESTRUCTURA, VALIDACIÓN DE CONECTIVIDAD,
// CAMBIO DE LLAVES, HISTORIAL DE RIEGO Y CÁLCULO DE RUTAS
// =========================================================================
function validarConectividadRed(nodos, tuberias) {
    const errores = [];
    const mapaNodos = new Map(nodos.map(n => [n.id, n]));
    const paresVistos = new Set();
    for (const t of tuberias) {
        const na = mapaNodos.get(t.nodoAId);
        const nb = mapaNodos.get(t.nodoBId);
        if (!na || !nb) {
            errores.push(`Tubería inválida (${t.id}): conecta con un elemento inexistente.`);
            continue;
        }
        if (na.id === nb.id) {
            errores.push(`Regla de conectividad violada: El elemento "${na.codigoEtiqueta}" no puede conectarse consigo mismo.`);
            continue;
        }
        const parKey = [na.id, nb.id].sort().join('::');
        if (paresVistos.has(parKey)) {
            errores.push(`Regla de conectividad violada: Ya existe una tubería directa entre "${na.codigoEtiqueta}" y "${nb.codigoEtiqueta}".`);
        }
        paresVistos.add(parKey);
        // Reglas hidráulicas del dominio:
        if (na.tipo === 'POZO' && nb.tipo === 'POZO') {
            errores.push(`Regla de conectividad violada: No se permite conectar directamente dos pozos ("${na.codigoEtiqueta}" y "${nb.codigoEtiqueta}").`);
        }
        if (na.tipo === 'SECTOR_RIEGO' && nb.tipo === 'SECTOR_RIEGO') {
            errores.push(`Regla de conectividad violada: No se permite conectar directamente dos sectores de riego ("${na.codigoEtiqueta}" y "${nb.codigoEtiqueta}") sin una válvula de control.`);
        }
        if ((na.tipo === 'POZO' && nb.tipo === 'SECTOR_RIEGO') ||
            (na.tipo === 'SECTOR_RIEGO' && nb.tipo === 'POZO')) {
            errores.push(`Regla de conectividad violada: No se puede conectar un Pozo ("${na.tipo === 'POZO' ? na.codigoEtiqueta : nb.codigoEtiqueta}") directamente a un Sector sin pasar por al menos una Válvula (llave).`);
        }
    }
    return errores;
}
const obtenerRedHidraulica = async (_req, res) => {
    const state = store_1.store.getState();
    res.json({
        nodos: state.nodos,
        tuberias: state.tuberias
    });
};
exports.obtenerRedHidraulica = obtenerRedHidraulica;
const guardarRedHidraulica = async (req, res) => {
    const { nodos = [], tuberias = [] } = req.body;
    // HU-3: Validar reglas de conectividad antes de guardar
    const erroresConectividad = validarConectividadRed(nodos, tuberias);
    if (erroresConectividad.length > 0) {
        res.status(400).json({
            status: 'error',
            error: erroresConectividad[0],
            reglasVioladas: erroresConectividad
        });
        return;
    }
    const state = store_1.store.getState();
    state.nodos = nodos.map((n) => ({
        id: n.id,
        codigoEtiqueta: n.codigoEtiqueta,
        tipo: n.tipo,
        posXPorcentaje: Number(n.posXPorcentaje),
        posYPorcentaje: Number(n.posYPorcentaje),
        estadoOperativo: n.estadoOperativo || 'OPERATIVO',
        estadoValvula: n.estadoValvula || 'CERRADA'
    }));
    state.tuberias = tuberias.map((t) => ({
        id: t.id,
        nodoAId: t.nodoAId,
        nodoBId: t.nodoBId,
        operativa: Boolean(t.operativa),
        puntosControl: Array.isArray(t.puntosControl) ? t.puntosControl : []
    }));
    store_1.store.commit();
    res.json({
        status: 'ok',
        mensaje: 'Mapa de infraestructura hidráulica validado y guardado exitosamente.'
    });
};
exports.guardarRedHidraulica = guardarRedHidraulica;
// HU-2: Cambiar apertura/cierre de llave -> guarda en historial de riego y genera notificación al admin
const cambiarEstadoValvula = async (req, res) => {
    const { id_registro, nodo_id, estado_nuevo, usuario_id = 'usr-trab-01', usuario_nombre = 'Trabajador', fecha_hora, sincronizado_offline = false, motivo = '' } = req.body;
    const state = store_1.store.getState();
    // Evitar duplicados si ya se procesó este id_registro en sincronización offline
    if (id_registro && state.historial_riego.some(h => h.id === id_registro)) {
        const existente = state.historial_riego.find(h => h.id === id_registro);
        res.json({
            mensaje: 'Registro de llave ya sincronizado previamente',
            registro: existente,
            duplicadoIgnorado: true
        });
        return;
    }
    const nodo = state.nodos.find(n => n.id === nodo_id);
    if (!nodo) {
        res.status(404).json({ error: 'La llave o válvula indicada no existe en el mapa.' });
        return;
    }
    const estadoAnterior = nodo.estadoValvula || 'CERRADA';
    const nuevoEstado = estado_nuevo === 'ABIERTA' || estado_nuevo === 'CERRADA'
        ? estado_nuevo
        : estadoAnterior === 'ABIERTA'
            ? 'CERRADA'
            : 'ABIERTA';
    nodo.estadoValvula = nuevoEstado;
    const timestamp = fecha_hora || new Date().toISOString();
    const registroHistorial = {
        id: id_registro || generarId('hr'),
        nodo_id: nodo.id,
        codigo_etiqueta: nodo.codigoEtiqueta,
        estado_anterior: estadoAnterior,
        estado_nuevo: nuevoEstado,
        usuario_id,
        usuario_nombre,
        fecha_hora: timestamp,
        sincronizado_offline: Boolean(sincronizado_offline),
        motivo: motivo || (nuevoEstado === 'ABIERTA' ? 'Apertura de válvula' : 'Cierre de válvula')
    };
    state.historial_riego.unshift(registroHistorial);
    // HU-2 Criterio 2: Generar notificación automática para el administrador
    state.notificaciones.unshift({
        id: generarId('not-llave'),
        tipo: 'CAMBIO_LLAVE',
        titulo: `Cambio en apertura de llave: ${nodo.codigoEtiqueta} → ${nuevoEstado}`,
        mensaje: `${usuario_nombre} cambió el estado de la llave "${nodo.codigoEtiqueta}" de ${estadoAnterior} a ${nuevoEstado}${sincronizado_offline ? ' (sincronizado tras conexión)' : ''}.`,
        fecha_hora: new Date().toISOString(),
        leida: false,
        referencia_id: nodo.id,
        datos_extra: registroHistorial
    });
    store_1.store.commit();
    res.status(201).json({
        mensaje: `Estado de llave ${nodo.codigoEtiqueta} actualizado a ${nuevoEstado} y notificado al administrador.`,
        nodo,
        registro: registroHistorial
    });
};
exports.cambiarEstadoValvula = cambiarEstadoValvula;
const sincronizarCambiosValvulasOffline = async (req, res) => {
    const { cambios = [] } = req.body;
    const state = store_1.store.getState();
    const procesados = [];
    for (const c of cambios) {
        if (c.id_registro && state.historial_riego.some(h => h.id === c.id_registro)) {
            procesados.push(c.id_registro);
            continue;
        }
        const nodo = state.nodos.find(n => n.id === c.nodo_id);
        if (!nodo)
            continue;
        const estadoAnterior = c.estado_anterior || nodo.estadoValvula || 'CERRADA';
        const nuevoEstado = c.estado_nuevo === 'ABIERTA' ? 'ABIERTA' : 'CERRADA';
        nodo.estadoValvula = nuevoEstado;
        const reg = {
            id: c.id_registro || generarId('hr'),
            nodo_id: nodo.id,
            codigo_etiqueta: nodo.codigoEtiqueta,
            estado_anterior: estadoAnterior,
            estado_nuevo: nuevoEstado,
            usuario_id: c.usuario_id || 'usr-trab-01',
            usuario_nombre: c.usuario_nombre || 'Trabajador',
            fecha_hora: c.fecha_hora || new Date().toISOString(),
            sincronizado_offline: true,
            motivo: c.motivo || 'Cambio registrado sin conexión y sincronizado'
        };
        state.historial_riego.unshift(reg);
        state.notificaciones.unshift({
            id: generarId('not-llave'),
            tipo: 'CAMBIO_LLAVE',
            titulo: `Cambio en apertura de llave (Sincronizado): ${nodo.codigoEtiqueta} → ${nuevoEstado}`,
            mensaje: `${reg.usuario_nombre} realizó un cambio en "${nodo.codigoEtiqueta}" (${estadoAnterior} → ${nuevoEstado}) y se ha sincronizado en el historial de riego.`,
            fecha_hora: new Date().toISOString(),
            leida: false,
            referencia_id: nodo.id,
            datos_extra: reg
        });
        procesados.push(reg.id);
    }
    store_1.store.commit();
    res.json({
        mensaje: 'Cambios de llaves sincronizados correctamente',
        sincronizadosIds: procesados
    });
};
exports.sincronizarCambiosValvulasOffline = sincronizarCambiosValvulasOffline;
const listarHistorialRiego = async (_req, res) => {
    const state = store_1.store.getState();
    const ordenado = [...state.historial_riego].sort((a, b) => new Date(b.fecha_hora).getTime() - new Date(a.fecha_hora).getTime());
    res.json(ordenado);
};
exports.listarHistorialRiego = listarHistorialRiego;
// HU-4: Calcular ruta de agua e indicar llaves a abrir en orden secuencial
const obtenerRutaAgua = async (req, res) => {
    const { origen_id, destino_id } = req.body;
    const state = store_1.store.getState();
    const nodosAdaptados = state.nodos.map(n => ({
        id: n.id,
        codigo_etiqueta: n.codigoEtiqueta,
        tipo: n.tipo,
        estado_operativo: n.estadoOperativo,
        estado_valvula: n.estadoValvula
    }));
    const tuberiasAdaptadas = state.tuberias.map(t => ({
        id: t.id,
        nodo_a_id: t.nodoAId,
        nodo_b_id: t.nodoBId,
        operativa: t.operativa
    }));
    const resultado = (0, waterRouting_1.calcularRutaAgua)(origen_id, destino_id, nodosAdaptados, tuberiasAdaptadas);
    res.json(resultado);
};
exports.obtenerRutaAgua = obtenerRutaAgua;
// =========================================================================
// HU-8 y HU-9: COMPRAS / EGRESOS (SALDO PENDIENTE, ABONOS, NOTAS)
// =========================================================================
const listarEgresos = async (_req, res) => {
    const state = store_1.store.getState();
    store_1.store.recalcularNotificacionesDeudas();
    const resultado = state.compras
        .filter(c => !c.eliminado)
        .map(c => ({
        ...c,
        abonos: state.abonos.filter(a => a.egreso_id === c.id)
    }))
        .sort((a, b) => new Date(b.fecha_operacion).getTime() - new Date(a.fecha_operacion).getTime());
    res.json(resultado);
};
exports.listarEgresos = listarEgresos;
const crearEgreso = async (req, res) => {
    const { fecha_operacion, categoria_id = 1, categoria_nombre = 'Insumos y Suministros', producto_concepto, cantidad = 1, unidad_medida = 'Unidad', precio_unitario, parcela_id = null, monto_total, pagada_completamente, monto_pagado, metodo_pago = 'EFECTIVO', proveedor_acreedor = 'Proveedor General', anotacion = null, creado_por = 'usr-admin-01', registrado_por = 'Rafael Administrador General' } = req.body;
    const cantNum = Number(cantidad) || 1;
    const totalCalc = Number(monto_total) || Number(precio_unitario || 0) * cantNum;
    const precioUnitCalc = Number(precio_unitario) || (cantNum > 0 ? Number((totalCalc / cantNum).toFixed(2)) : totalCalc);
    if (!producto_concepto || totalCalc <= 0) {
        res.status(400).json({ error: 'Debe especificar el concepto/producto y un importe total mayor a 0.' });
        return;
    }
    let pagadoCalc = pagada_completamente === true ? totalCalc : Number(monto_pagado ?? 0);
    if (pagadoCalc < 0)
        pagadoCalc = 0;
    if (pagadoCalc > totalCalc)
        pagadoCalc = totalCalc;
    const saldoPendiente = Number((totalCalc - pagadoCalc).toFixed(2));
    const estadoPago = saldoPendiente <= 0.009 ? 'LIQUIDADA' : 'PENDIENTE_DE_PAGO';
    const nuevaCompra = {
        id: generarId('comp'),
        fecha_operacion: fecha_operacion || new Date().toISOString(),
        categoria_id: Number(categoria_id) || 1,
        categoria_nombre: String(categoria_nombre),
        producto_concepto: String(producto_concepto).trim(),
        cantidad: cantNum,
        unidad_medida: String(unidad_medida || 'Unidad'),
        precio_unitario: precioUnitCalc,
        parcela_id: parcela_id || null,
        monto_total: totalCalc,
        monto_pagado: pagadoCalc,
        saldo_pendiente: saldoPendiente,
        estado_pago: estadoPago,
        metodo_pago: String(metodo_pago || 'EFECTIVO'),
        proveedor_acreedor: String(proveedor_acreedor || 'Proveedor General').trim(),
        anotacion: anotacion && String(anotacion).trim() ? String(anotacion).trim() : null,
        creado_por,
        registrado_por,
        eliminado: false
    };
    const state = store_1.store.getState();
    state.compras.unshift(nuevaCompra);
    store_1.store.commit();
    res.status(201).json({
        mensaje: 'Compra registrada exitosamente',
        compra: nuevaCompra
    });
};
exports.crearEgreso = crearEgreso;
const actualizarNotaCompra = async (req, res) => {
    const { id } = req.params;
    const { anotacion } = req.body;
    const state = store_1.store.getState();
    const compra = state.compras.find(c => c.id === id && !c.eliminado);
    if (!compra) {
        res.status(404).json({ error: 'Compra no encontrada' });
        return;
    }
    compra.anotacion = anotacion && String(anotacion).trim() ? String(anotacion).trim() : null;
    store_1.store.commit();
    res.json({ mensaje: 'Nota de la compra actualizada correctamente', compra });
};
exports.actualizarNotaCompra = actualizarNotaCompra;
// =========================================================================
// HU-7 y HU-9: VENTAS, DEUDAS DE CLIENTES, ABONOS Y NOTAS
// =========================================================================
const listarVentas = async (_req, res) => {
    const state = store_1.store.getState();
    store_1.store.recalcularNotificacionesDeudas();
    const resultado = state.ventas
        .filter(v => !v.eliminado)
        .map(v => ({
        ...v,
        abonos: state.abonos.filter(a => a.venta_id === v.id)
    }))
        .sort((a, b) => new Date(b.fecha_operacion).getTime() - new Date(a.fecha_operacion).getTime());
    res.json(resultado);
};
exports.listarVentas = listarVentas;
const crearVenta = async (req, res) => {
    const { fecha_operacion, producto, parcela_origen_id = null, tipo_metrica = 'PESO', unidad_medida = 'Tonelada', cantidad, precio_unitario, monto_cobrado = 0, cliente, anotacion = null, creado_por = 'usr-admin-01', registrado_por = 'Rafael Administrador General' } = req.body;
    const cantNum = Number(cantidad);
    const precioNum = Number(precio_unitario);
    if (!producto || !cliente || cantNum <= 0 || precioNum <= 0) {
        res.status(400).json({ error: 'Debe ingresar producto, cliente, cantidad y precio unitario válidos.' });
        return;
    }
    const montoTotal = Number((cantNum * precioNum).toFixed(2));
    let cobradoNum = Number(monto_cobrado ?? 0);
    if (cobradoNum < 0)
        cobradoNum = 0;
    if (cobradoNum > montoTotal)
        cobradoNum = montoTotal;
    const saldoPendiente = Number((montoTotal - cobradoNum).toFixed(2));
    const estadoPago = saldoPendiente <= 0.009 ? 'LIQUIDADA' : 'PENDIENTE_DE_PAGO';
    const nuevaVenta = {
        id: generarId('ven'),
        fecha_operacion: fecha_operacion || new Date().toISOString(),
        producto: String(producto).trim(),
        parcela_origen_id: parcela_origen_id || null,
        tipo_metrica: String(tipo_metrica),
        unidad_medida: String(unidad_medida),
        cantidad: cantNum,
        precio_unitario: precioNum,
        monto_total: montoTotal,
        monto_cobrado: cobradoNum,
        saldo_pendiente: saldoPendiente,
        estado_pago: estadoPago,
        cliente: String(cliente).trim(),
        anotacion: anotacion && String(anotacion).trim() ? String(anotacion).trim() : null,
        creado_por,
        registrado_por,
        eliminado: false
    };
    const state = store_1.store.getState();
    state.ventas.unshift(nuevaVenta);
    store_1.store.commit(); // Recalcula automáticamente las notificaciones de deuda (HU-7)
    res.status(201).json({
        mensaje: 'Venta registrada exitosamente',
        venta: nuevaVenta
    });
};
exports.crearVenta = crearVenta;
const actualizarNotaVenta = async (req, res) => {
    const { id } = req.params;
    const { anotacion } = req.body;
    const state = store_1.store.getState();
    const venta = state.ventas.find(v => v.id === id && !v.eliminado);
    if (!venta) {
        res.status(404).json({ error: 'Venta no encontrada' });
        return;
    }
    venta.anotacion = anotacion && String(anotacion).trim() ? String(anotacion).trim() : null;
    store_1.store.commit();
    res.json({ mensaje: 'Nota de la venta actualizada correctamente', venta });
};
exports.actualizarNotaVenta = actualizarNotaVenta;
// HU-7: Consultar clientes con una o más deudas pendientes
const listarDeudasClientes = async (_req, res) => {
    const state = store_1.store.getState();
    store_1.store.recalcularNotificacionesDeudas();
    const mapaClientes = new Map();
    for (const v of state.ventas) {
        if (v.eliminado || v.saldo_pendiente <= 0.009)
            continue;
        const cli = v.cliente;
        const actual = mapaClientes.get(cli) || {
            cliente: cli,
            numero_adeudos: 0,
            importe_pendiente: 0,
            ventas_pendientes: []
        };
        actual.numero_adeudos += 1;
        actual.importe_pendiente = Number((actual.importe_pendiente + v.saldo_pendiente).toFixed(2));
        actual.ventas_pendientes.push(v);
        mapaClientes.set(cli, actual);
    }
    res.json(Array.from(mapaClientes.values()));
};
exports.listarDeudasClientes = listarDeudasClientes;
// HU-7 y HU-8: Registrar abono (pago parcial o liquidación total) en Ventas o Compras
const registrarAbono = async (req, res) => {
    const { tipo_flujo, egreso_id, venta_id, monto, metodo_pago = 'EFECTIVO', anotacion = null, creado_por = 'usr-admin-01', registrado_por = 'Rafael Administrador General' } = req.body;
    const montoNum = Number(monto);
    if (!montoNum || montoNum <= 0) {
        res.status(400).json({ error: 'El monto del abono debe ser mayor a $0.00' });
        return;
    }
    const state = store_1.store.getState();
    if (venta_id) {
        const venta = state.ventas.find(v => v.id === venta_id && !v.eliminado);
        if (!venta) {
            res.status(404).json({ error: 'Venta no encontrada' });
            return;
        }
        const abonoEfectivo = Math.min(montoNum, venta.saldo_pendiente);
        venta.monto_cobrado = Number((venta.monto_cobrado + abonoEfectivo).toFixed(2));
        venta.saldo_pendiente = Math.max(0, Number((venta.monto_total - venta.monto_cobrado).toFixed(2)));
        venta.estado_pago = venta.saldo_pendiente <= 0.009 ? 'LIQUIDADA' : 'PENDIENTE_DE_PAGO';
        const nuevoAbono = {
            id: generarId('abo'),
            fecha_abono: new Date().toISOString(),
            tipo_flujo: 'INGRESO_VENTA',
            egreso_id: null,
            venta_id: venta.id,
            monto: abonoEfectivo,
            metodo_pago,
            anotacion: anotacion ? String(anotacion).trim() : `Abono a venta de ${venta.producto} (${venta.cliente})`,
            creado_por,
            registrado_por
        };
        state.abonos.unshift(nuevoAbono);
        store_1.store.commit();
        res.status(201).json({
            mensaje: venta.estado_pago === 'LIQUIDADA'
                ? `Deuda liquidada completamente para ${venta.cliente}.`
                : `Abono registrado. Saldo pendiente actualizado: $${venta.saldo_pendiente.toFixed(2)}`,
            venta,
            abono: nuevoAbono
        });
        return;
    }
    if (egreso_id) {
        const compra = state.compras.find(c => c.id === egreso_id && !c.eliminado);
        if (!compra) {
            res.status(404).json({ error: 'Compra no encontrada' });
            return;
        }
        const abonoEfectivo = Math.min(montoNum, compra.saldo_pendiente);
        compra.monto_pagado = Number((compra.monto_pagado + abonoEfectivo).toFixed(2));
        compra.saldo_pendiente = Math.max(0, Number((compra.monto_total - compra.monto_pagado).toFixed(2)));
        compra.estado_pago = compra.saldo_pendiente <= 0.009 ? 'LIQUIDADA' : 'PENDIENTE_DE_PAGO';
        const nuevoAbono = {
            id: generarId('abo'),
            fecha_abono: new Date().toISOString(),
            tipo_flujo: 'PAGO_COMPRA',
            egreso_id: compra.id,
            venta_id: null,
            monto: abonoEfectivo,
            metodo_pago,
            anotacion: anotacion ? String(anotacion).trim() : `Abono a compra de ${compra.producto_concepto} (${compra.proveedor_acreedor})`,
            creado_por,
            registrado_por
        };
        state.abonos.unshift(nuevoAbono);
        store_1.store.commit();
        res.status(201).json({
            mensaje: compra.estado_pago === 'LIQUIDADA'
                ? 'La compra ha quedado liquidada completamente.'
                : `Abono registrado. Saldo pendiente actualizado: $${compra.saldo_pendiente.toFixed(2)}`,
            compra,
            abono: nuevoAbono
        });
        return;
    }
    res.status(400).json({ error: 'Debe indicar venta_id o egreso_id para aplicar el abono.' });
};
exports.registrarAbono = registrarAbono;
// =========================================================================
// HU-5: REPORTE DE TRANSACCIONES POR DÍA Y/O POR RANGO DE FECHAS
// =========================================================================
const consultarTransacciones = async (req, res) => {
    const { modo = 'dia', fecha, fecha_inicio, fecha_fin, tipo = 'TODOS' } = req.query;
    const state = store_1.store.getState();
    const hoy = new Date().toISOString().substring(0, 10);
    let desde = hoy;
    let hasta = hoy;
    if (modo === 'dia') {
        desde = fecha ? String(fecha).substring(0, 10) : hoy;
        hasta = desde;
    }
    else {
        desde = fecha_inicio ? String(fecha_inicio).substring(0, 10) : '2000-01-01';
        hasta = fecha_fin ? String(fecha_fin).substring(0, 10) : '2099-12-31';
    }
    const lista = [];
    for (const v of state.ventas) {
        if (v.eliminado)
            continue;
        const f = v.fecha_operacion.substring(0, 10);
        if (f >= desde && f <= hasta) {
            lista.push({
                id: v.id,
                tipo: 'VENTA',
                fecha: v.fecha_operacion,
                concepto: `Venta: ${v.producto} (${v.cantidad} ${v.unidad_medida})`,
                contraparte: v.cliente,
                importe: v.monto_total,
                monto_pagado_o_cobrado: v.monto_cobrado,
                saldo_pendiente: v.saldo_pendiente,
                estado_pago: v.estado_pago,
                observaciones: v.anotacion || 'No existen observaciones asociadas'
            });
        }
    }
    for (const c of state.compras) {
        if (c.eliminado)
            continue;
        const f = c.fecha_operacion.substring(0, 10);
        if (f >= desde && f <= hasta) {
            lista.push({
                id: c.id,
                tipo: 'COMPRA',
                fecha: c.fecha_operacion,
                concepto: `Compra: ${c.producto_concepto} (${c.cantidad} ${c.unidad_medida})`,
                contraparte: c.proveedor_acreedor,
                importe: c.monto_total,
                monto_pagado_o_cobrado: c.monto_pagado,
                saldo_pendiente: c.saldo_pendiente,
                estado_pago: c.estado_pago,
                observaciones: c.anotacion || 'No existen observaciones asociadas'
            });
        }
    }
    for (const a of state.abonos) {
        const f = a.fecha_abono.substring(0, 10);
        if (f >= desde && f <= hasta) {
            lista.push({
                id: a.id,
                tipo: a.tipo_flujo === 'INGRESO_VENTA' ? 'ABONO_CLIENTE' : 'ABONO_PROVEEDOR',
                fecha: a.fecha_abono,
                concepto: a.anotacion || (a.tipo_flujo === 'INGRESO_VENTA' ? 'Abono de cliente' : 'Abono a proveedor'),
                contraparte: a.registrado_por,
                importe: a.monto,
                monto_pagado_o_cobrado: a.monto,
                saldo_pendiente: 0,
                estado_pago: 'APLICADO',
                observaciones: a.anotacion || 'No existen observaciones asociadas'
            });
        }
    }
    const filtradas = lista
        .filter(item => {
        if (!tipo || tipo === 'TODOS')
            return true;
        return item.tipo === tipo;
    })
        .sort((a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime());
    const totalVentas = filtradas.filter(t => t.tipo === 'VENTA').reduce((acc, x) => acc + x.importe, 0);
    const totalCompras = filtradas.filter(t => t.tipo === 'COMPRA').reduce((acc, x) => acc + x.importe, 0);
    res.json({
        periodo: { desde, hasta, modo },
        totalRegistros: filtradas.length,
        totalVentas,
        totalCompras,
        balanceNeto: totalVentas - totalCompras,
        transacciones: filtradas,
        mensajeVacio: filtradas.length === 0
            ? `No se encontraron transacciones registradas en el periodo seleccionado (${desde} a ${hasta}).`
            : null
    });
};
exports.consultarTransacciones = consultarTransacciones;
// =========================================================================
// HU-6: COMPARAR PRECIOS DE UN MISMO PRODUCTO EN UN PERIODO ESPECÍFICO
// =========================================================================
const compararPreciosProducto = async (req, res) => {
    const { producto, fecha_inicio, fecha_fin } = req.query;
    const state = store_1.store.getState();
    const todos = [];
    for (const c of state.compras) {
        if (c.eliminado)
            continue;
        todos.push({
            id: c.id,
            producto: c.producto_concepto,
            origen: 'COMPRA',
            fecha: c.fecha_operacion,
            contraparte: c.proveedor_acreedor,
            unidad_medida: c.unidad_medida || 'Unidad',
            cantidad: c.cantidad || 1,
            precio_unitario: c.precio_unitario || c.monto_total,
            monto_total: c.monto_total
        });
    }
    for (const v of state.ventas) {
        if (v.eliminado)
            continue;
        todos.push({
            id: v.id,
            producto: v.producto,
            origen: 'VENTA',
            fecha: v.fecha_operacion,
            contraparte: v.cliente,
            unidad_medida: v.unidad_medida || 'Tonelada',
            cantidad: v.cantidad,
            precio_unitario: v.precio_unitario,
            monto_total: v.monto_total
        });
    }
    const productosDisponibles = Array.from(new Set(todos.map(t => t.producto))).sort();
    const prodSeleccionado = producto ? String(producto) : productosDisponibles[0] || '';
    const desde = fecha_inicio ? String(fecha_inicio).substring(0, 10) : '2000-01-01';
    const hasta = fecha_fin ? String(fecha_fin).substring(0, 10) : '2099-12-31';
    const registrosFiltrados = todos
        .filter(r => {
        const mismaEtiqueta = r.producto.toLowerCase() === prodSeleccionado.toLowerCase();
        const f = r.fecha.substring(0, 10);
        return mismaEtiqueta && f >= desde && f <= hasta;
    })
        .sort((a, b) => new Date(a.fecha).getTime() - new Date(b.fecha).getTime());
    if (registrosFiltrados.length === 0) {
        res.json({
            productosDisponibles,
            productoSeleccionado: prodSeleccionado,
            periodo: { desde, hasta },
            precioMinimo: null,
            precioMaximo: null,
            precioPromedio: 0,
            variacionTotalMonto: 0,
            variacionTotalPorcentaje: 0,
            evolucionTabular: []
        });
        return;
    }
    let minReg = registrosFiltrados[0];
    let maxReg = registrosFiltrados[0];
    let suma = 0;
    for (const r of registrosFiltrados) {
        if (r.precio_unitario < minReg.precio_unitario)
            minReg = r;
        if (r.precio_unitario > maxReg.precio_unitario)
            maxReg = r;
        suma += r.precio_unitario;
    }
    const promedio = Number((suma / registrosFiltrados.length).toFixed(2));
    const primero = registrosFiltrados[0].precio_unitario;
    const ultimo = registrosFiltrados[registrosFiltrados.length - 1].precio_unitario;
    const variacionTotalMonto = Number((ultimo - primero).toFixed(2));
    const variacionTotalPorcentaje = primero > 0 ? Number((((ultimo - primero) / primero) * 100).toFixed(2)) : 0;
    const evolucionTabular = registrosFiltrados.map((r, idx) => {
        const prev = idx > 0 ? registrosFiltrados[idx - 1].precio_unitario : r.precio_unitario;
        const dif = Number((r.precio_unitario - prev).toFixed(2));
        const pct = idx > 0 && prev > 0 ? Number((((r.precio_unitario - prev) / prev) * 100).toFixed(2)) : 0;
        return {
            ...r,
            orden: idx + 1,
            diferenciaAnteriorMonto: dif,
            variacionAnteriorPorcentaje: pct,
            esMasBajo: r.precio_unitario === minReg.precio_unitario,
            esMasAlto: r.precio_unitario === maxReg.precio_unitario
        };
    });
    res.json({
        productosDisponibles,
        productoSeleccionado: prodSeleccionado,
        periodo: { desde, hasta },
        precioMinimo: minReg,
        precioMaximo: maxReg,
        precioPromedio: promedio,
        variacionTotalMonto,
        variacionTotalPorcentaje,
        evolucionTabular
    });
};
exports.compararPreciosProducto = compararPreciosProducto;
// =========================================================================
// HU-10 y HU-11: ACTIVIDADES, MODO OFFLINE Y REPORTE DIARIO
// =========================================================================
const listarActividades = async (req, res) => {
    const { fecha, trabajador_id } = req.query;
    const state = store_1.store.getState();
    let lista = [...state.actividades];
    if (fecha) {
        const f = String(fecha).substring(0, 10);
        lista = lista.filter(a => a.fecha === f);
    }
    if (trabajador_id) {
        lista = lista.filter(a => a.trabajador_id === String(trabajador_id));
    }
    lista.sort((a, b) => new Date(b.fecha_hora).getTime() - new Date(a.fecha_hora).getTime());
    res.json(lista);
};
exports.listarActividades = listarActividades;
const registrarActividad = async (req, res) => {
    const { id, tipo_actividad = 'RIEGO', descripcion, parcela_id = null, parcela_nombre = null, trabajador_id = 'usr-trab-01', trabajador_nombre = 'Trabajador', fecha, hora, fecha_hora, creada_offline = false } = req.body;
    if (!descripcion || !String(descripcion).trim()) {
        res.status(400).json({ error: 'Debe ingresar la descripción de la actividad realizada.' });
        return;
    }
    const state = store_1.store.getState();
    // HU-11 Criterio 5: Idempotencia para evitar duplicar actividades al reintentar sincronización
    if (id && state.actividades.some(a => a.id === id)) {
        const existente = state.actividades.find(a => a.id === id);
        existente.estado_sincronizacion = 'SINCRONIZADA';
        store_1.store.commit();
        res.json({
            mensaje: 'La actividad ya se encontraba sincronizada (sin duplicados)',
            actividad: existente
        });
        return;
    }
    const ahora = new Date();
    const fechaStr = fecha || ahora.toISOString().substring(0, 10);
    const horaStr = hora || ahora.toTimeString().substring(0, 5);
    let nombreParcela = parcela_nombre;
    if (parcela_id && !nombreParcela) {
        const p = state.parcelas.find(x => x.id === parcela_id);
        if (p)
            nombreParcela = p.nombre;
    }
    const nueva = {
        id: id || generarId('act'),
        tipo_actividad,
        descripcion: String(descripcion).trim(),
        parcela_id,
        parcela_nombre: nombreParcela || 'Área General del Rancho',
        trabajador_id,
        trabajador_nombre,
        fecha: fechaStr,
        hora: horaStr,
        fecha_hora: fecha_hora || `${fechaStr}T${horaStr}:00`,
        creada_offline: Boolean(creada_offline),
        estado_sincronizacion: 'SINCRONIZADA'
    };
    state.actividades.unshift(nueva);
    store_1.store.commit();
    res.status(201).json({
        mensaje: 'Actividad registrada y sincronizada correctamente',
        actividad: nueva
    });
};
exports.registrarActividad = registrarActividad;
const sincronizarActividadesOffline = async (req, res) => {
    const { actividades = [] } = req.body;
    const state = store_1.store.getState();
    const sincronizadas = [];
    for (const item of actividades) {
        const existente = item.id ? state.actividades.find(a => a.id === item.id) : undefined;
        if (existente) {
            existente.estado_sincronizacion = 'SINCRONIZADA';
            sincronizadas.push(existente);
            continue;
        }
        const ahora = new Date();
        const fechaStr = item.fecha || ahora.toISOString().substring(0, 10);
        const horaStr = item.hora || ahora.toTimeString().substring(0, 5);
        let nombreParcela = item.parcela_nombre;
        if (item.parcela_id && !nombreParcela) {
            const p = state.parcelas.find(x => x.id === item.parcela_id);
            if (p)
                nombreParcela = p.nombre;
        }
        const nueva = {
            id: item.id || generarId('act'),
            tipo_actividad: item.tipo_actividad || 'OTRA',
            descripcion: String(item.descripcion || '').trim(),
            parcela_id: item.parcela_id || null,
            parcela_nombre: nombreParcela || 'Área General del Rancho',
            trabajador_id: item.trabajador_id || 'usr-trab-01',
            trabajador_nombre: item.trabajador_nombre || 'Trabajador',
            fecha: fechaStr,
            hora: horaStr,
            fecha_hora: item.fecha_hora || `${fechaStr}T${horaStr}:00`,
            creada_offline: true,
            estado_sincronizacion: 'SINCRONIZADA'
        };
        state.actividades.unshift(nueva);
        sincronizadas.push(nueva);
    }
    store_1.store.commit();
    res.json({
        mensaje: `${sincronizadas.length} actividad(es) sincronizada(s) con el servidor sin duplicados.`,
        sincronizadas
    });
};
exports.sincronizarActividadesOffline = sincronizarActividadesOffline;
// HU-10: Reporte diario de actividades realizadas durante el día
const obtenerReporteDiarioActividades = async (req, res) => {
    const { fecha } = req.query;
    const state = store_1.store.getState();
    const fechaConsulta = fecha ? String(fecha).substring(0, 10) : new Date().toISOString().substring(0, 10);
    // Incluir tanto las actividades registradas como los eventos de riego/llaves de ese día
    const actividadesDelDia = state.actividades.filter(a => a.fecha === fechaConsulta);
    const cambiosLlavesDelDia = state.historial_riego
        .filter(h => h.fecha_hora.substring(0, 10) === fechaConsulta)
        .map(h => ({
        id: `riego-${h.id}`,
        tipo_actividad: 'RIEGO',
        descripcion: `Operación de llave ${h.codigo_etiqueta}: cambio de ${h.estado_anterior} a ${h.estado_nuevo} (${h.motivo || 'Control de riego'})`,
        parcela_id: null,
        parcela_nombre: 'Red Hidráulica',
        trabajador_id: h.usuario_id,
        trabajador_nombre: h.usuario_nombre,
        fecha: h.fecha_hora.substring(0, 10),
        hora: h.fecha_hora.substring(11, 16) || '08:00',
        fecha_hora: h.fecha_hora,
        creada_offline: h.sincronizado_offline,
        estado_sincronizacion: 'SINCRONIZADA'
    }));
    const todas = [...actividadesDelDia, ...cambiosLlavesDelDia].sort((a, b) => new Date(a.fecha_hora).getTime() - new Date(b.fecha_hora).getTime());
    const conteoPorTipo = {};
    for (const act of todas) {
        conteoPorTipo[act.tipo_actividad] = (conteoPorTipo[act.tipo_actividad] || 0) + 1;
    }
    res.json({
        fecha: fechaConsulta,
        horaCorteConfigurada: state.configuracion.hora_corte_reporte_diario,
        generadoEn: new Date().toISOString(),
        totalActividades: todas.length,
        conteoPorTipo,
        actividades: todas,
        sinActividades: todas.length === 0,
        mensajeEstado: todas.length === 0
            ? `No se registraron actividades durante el día (${fechaConsulta}).`
            : `Reporte diario de la jornada ${fechaConsulta} con ${todas.length} actividad(es) registrada(s).`
    });
};
exports.obtenerReporteDiarioActividades = obtenerReporteDiarioActividades;
const configurarYGenerarReporteDiario = async (req, res) => {
    const { fecha, hora_corte } = req.body;
    const state = store_1.store.getState();
    const fechaObj = fecha ? String(fecha).substring(0, 10) : new Date().toISOString().substring(0, 10);
    if (hora_corte) {
        state.configuracion.hora_corte_reporte_diario = String(hora_corte);
    }
    state.configuracion.ultimo_reporte_generado_fecha = fechaObj;
    const totalAct = state.actividades.filter(a => a.fecha === fechaObj).length +
        state.historial_riego.filter(h => h.fecha_hora.substring(0, 10) === fechaObj).length;
    const texto = totalAct === 0
        ? `Jornada finalizada (${fechaObj}): No hubo actividades registradas durante el día.`
        : `Jornada finalizada (${fechaObj}): Se registraron ${totalAct} actividades en el reporte diario.`;
    state.notificaciones.unshift({
        id: generarId('not-rep'),
        tipo: 'REPORTE_DIARIO',
        titulo: `Reporte Diario de Actividades (${fechaObj})`,
        mensaje: texto,
        fecha_hora: new Date().toISOString(),
        leida: false,
        referencia_id: fechaObj
    });
    store_1.store.commit();
    res.json({
        mensaje: 'Reporte diario generado y enviado a las notificaciones del administrador.',
        hora_corte: state.configuracion.hora_corte_reporte_diario
    });
};
exports.configurarYGenerarReporteDiario = configurarYGenerarReporteDiario;
// =========================================================================
// HU-12 y HU-13: PARCELAS, HISTORIAL DE CULTIVOS Y NOTAS DE PARCELAS
// =========================================================================
const listarParcelas = async (_req, res) => {
    const state = store_1.store.getState();
    const resultado = state.parcelas.map(p => {
        const cultivos = state.cultivos_parcela.filter(c => c.parcela_id === p.id);
        const cultivoActual = cultivos.find(c => c.activo) || null;
        const historialCultivos = cultivos
            .filter(c => !c.activo)
            .sort((a, b) => new Date(b.fecha_inicio).getTime() - new Date(a.fecha_inicio).getTime());
        // HU-13 Criterio 4: Notas ordenadas cronológicamente
        const notas = state.notas_parcela
            .filter(n => n.parcela_id === p.id)
            .sort((a, b) => new Date(a.fecha_registro).getTime() - new Date(b.fecha_registro).getTime());
        return {
            ...p,
            cultivoActual,
            historialCultivos,
            notas
        };
    });
    res.json(resultado);
};
exports.listarParcelas = listarParcelas;
const crearParcela = async (req, res) => {
    const { codigo, nombre, superficie_ha = 1, ubicacion = '', sector_riego_id = null } = req.body;
    if (!nombre || !String(nombre).trim()) {
        res.status(400).json({ error: 'El nombre de la parcela es obligatorio.' });
        return;
    }
    const state = store_1.store.getState();
    const nuevaParcela = {
        id: generarId('parc'),
        codigo: codigo ? String(codigo).trim() : `PAR-0${state.parcelas.length + 1}`,
        nombre: String(nombre).trim(),
        superficie_ha: Number(superficie_ha) || 1,
        ubicacion: String(ubicacion || '').trim(),
        sector_riego_id
    };
    state.parcelas.push(nuevaParcela);
    store_1.store.commit();
    res.status(201).json({ mensaje: 'Parcela registrada correctamente', parcela: nuevaParcela });
};
exports.crearParcela = crearParcela;
// HU-12: Registrar nuevo cultivo en una parcela (conservando el anterior en el historial)
const registrarCultivoParcela = async (req, res) => {
    const id = String(req.params.id);
    const { nombre_cultivo, variedad = '', fecha_inicio, datos_ciclo, registrado_por = 'Rafael Administrador General' } = req.body;
    if (!nombre_cultivo || !String(nombre_cultivo).trim() || !fecha_inicio || !datos_ciclo || !String(datos_ciclo).trim()) {
        res.status(400).json({
            error: 'Debe ingresar el nombre del cultivo, la fecha de inicio y los datos del ciclo de cultivo.'
        });
        return;
    }
    const state = store_1.store.getState();
    const parcela = state.parcelas.find(p => p.id === id);
    if (!parcela) {
        res.status(404).json({ error: 'Parcela no encontrada' });
        return;
    }
    // HU-12 Criterio 5: Si ya tenía un cultivo activo, cerrarlo y conservarlo en el historial
    for (const c of state.cultivos_parcela) {
        if (c.parcela_id === id && c.activo) {
            c.activo = false;
            c.estado_ciclo = 'FINALIZADO';
            c.fecha_fin = fecha_inicio; // Cierra el periodo anterior en la fecha de inicio del nuevo ciclo
        }
    }
    const nuevoCultivo = {
        id: generarId('cult'),
        parcela_id: id,
        nombre_cultivo: String(nombre_cultivo).trim(),
        variedad: String(variedad || 'Estándar').trim(),
        fecha_inicio: String(fecha_inicio).substring(0, 10),
        fecha_fin: null,
        datos_ciclo: String(datos_ciclo).trim(),
        estado_ciclo: 'EN_CURSO',
        activo: true,
        registrado_por
    };
    state.cultivos_parcela.push(nuevoCultivo);
    store_1.store.commit();
    res.status(201).json({
        mensaje: 'Nuevo cultivo registrado como actual; el cultivo anterior fue conservado en el historial.',
        cultivo: nuevoCultivo
    });
};
exports.registrarCultivoParcela = registrarCultivoParcela;
// HU-13: Agregar nota sobre una parcela con fecha y usuario
const agregarNotaParcela = async (req, res) => {
    const id = String(req.params.id);
    const { contenido, usuario_id = 'usr-admin-01', usuario_nombre = 'Rafael Administrador General' } = req.body;
    if (!contenido || !String(contenido).trim()) {
        res.status(400).json({ error: 'El contenido de la nota sobre la parcela no puede estar vacío.' });
        return;
    }
    const state = store_1.store.getState();
    const parcela = state.parcelas.find(p => p.id === id);
    if (!parcela) {
        res.status(404).json({ error: 'Parcela no encontrada' });
        return;
    }
    const nuevaNota = {
        id: generarId('np'),
        parcela_id: id,
        contenido: String(contenido).trim(),
        fecha_registro: new Date().toISOString(),
        usuario_id,
        usuario_nombre
    };
    state.notas_parcela.push(nuevaNota);
    store_1.store.commit();
    res.status(201).json({
        mensaje: 'Nota asociada a la parcela correctamente',
        nota: nuevaNota
    });
};
exports.agregarNotaParcela = agregarNotaParcela;
// =========================================================================
// NOTIFICACIONES DEL ADMINISTRADOR (HU-2, HU-7, HU-10)
// =========================================================================
const listarNotificaciones = async (_req, res) => {
    const state = store_1.store.getState();
    store_1.store.recalcularNotificacionesDeudas();
    const ordenadas = [...state.notificaciones].sort((a, b) => new Date(b.fecha_hora).getTime() - new Date(a.fecha_hora).getTime());
    res.json({
        noLeidas: ordenadas.filter(n => !n.leida).length,
        notificaciones: ordenadas
    });
};
exports.listarNotificaciones = listarNotificaciones;
const marcarNotificacionLeida = async (req, res) => {
    const { id } = req.params;
    const state = store_1.store.getState();
    const not = state.notificaciones.find(n => n.id === id);
    if (not) {
        not.leida = true;
        store_1.store.commit();
    }
    res.json({ status: 'ok' });
};
exports.marcarNotificacionLeida = marcarNotificacionLeida;
const marcarTodasNotificacionesLeidas = async (_req, res) => {
    const state = store_1.store.getState();
    state.notificaciones.forEach(n => (n.leida = true));
    store_1.store.commit();
    res.json({ status: 'ok' });
};
exports.marcarTodasNotificacionesLeidas = marcarTodasNotificacionesLeidas;
//# sourceMappingURL=mainController.js.map