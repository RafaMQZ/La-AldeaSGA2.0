"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const dotenv_1 = __importDefault(require("dotenv"));
const path_1 = __importDefault(require("path"));
const db_1 = require("./config/db");
const store_1 = require("./config/store");
const postgresSync_1 = require("./services/postgresSync");
const mainController_1 = require("./controllers/mainController");
dotenv_1.default.config();
const app = (0, express_1.default)();
const PORT = process.env.PORT || 3000;
app.use((0, cors_1.default)());
app.use(express_1.default.json());
app.use('/uploads', express_1.default.static(path_1.default.join(__dirname, '../uploads')));
app.use(express_1.default.static(path_1.default.join(__dirname, '../public')));
// --- HU-1: Usuarios y Roles ---
app.get('/api/usuarios', mainController_1.listarUsuarios);
app.post('/api/usuarios', mainController_1.crearUsuario);
app.post('/api/auth/login', mainController_1.loginUsuario);
app.patch('/api/usuarios/:id', mainController_1.actualizarEstadoUsuario);
// --- HU-2, HU-3, HU-4: Mapa Hidráulico, Válvulas, Historial de Riego y Rutas ---
app.get('/api/agua/obtener-red', mainController_1.obtenerRedHidraulica);
app.post('/api/agua/guardar-red', mainController_1.guardarRedHidraulica);
app.post('/api/agua/calcular-ruta', mainController_1.obtenerRutaAgua);
app.post('/api/agua/valvulas/cambio', mainController_1.cambiarEstadoValvula);
app.post('/api/agua/valvulas/sincronizar', mainController_1.sincronizarCambiosValvulasOffline);
app.get('/api/agua/historial-riego', mainController_1.listarHistorialRiego);
// --- HU-8, HU-9: Compras / Egresos ---
app.get('/api/egresos', mainController_1.listarEgresos);
app.post('/api/egresos', mainController_1.crearEgreso);
app.patch('/api/egresos/:id/nota', mainController_1.actualizarNotaCompra);
// --- HU-7, HU-9: Ventas y Deudas de Clientes ---
app.get('/api/ventas', mainController_1.listarVentas);
app.post('/api/ventas', mainController_1.crearVenta);
app.patch('/api/ventas/:id/nota', mainController_1.actualizarNotaVenta);
app.get('/api/clientes/deudas', mainController_1.listarDeudasClientes);
// --- HU-7, HU-8: Abonos ---
app.post('/api/abonos', mainController_1.registrarAbono);
// --- HU-5: Reportes de Transacciones ---
app.get('/api/transacciones', mainController_1.consultarTransacciones);
// --- HU-6: Comparador de Precios por Producto ---
app.get('/api/precios/comparar', mainController_1.compararPreciosProducto);
// --- HU-10, HU-11: Actividades, Sincronización Offline y Reporte Diario ---
app.get('/api/actividades', mainController_1.listarActividades);
app.post('/api/actividades', mainController_1.registrarActividad);
app.post('/api/actividades/sincronizar', mainController_1.sincronizarActividadesOffline);
app.get('/api/actividades/reporte-diario', mainController_1.obtenerReporteDiarioActividades);
app.post('/api/actividades/reporte-diario/generar', mainController_1.configurarYGenerarReporteDiario);
// --- HU-12, HU-13: Parcelas, Cultivos e Historial y Notas de Parcelas ---
app.get('/api/parcelas', mainController_1.listarParcelas);
app.post('/api/parcelas', mainController_1.crearParcela);
app.post('/api/parcelas/:id/cultivos', mainController_1.registrarCultivoParcela);
app.post('/api/parcelas/:id/notas', mainController_1.agregarNotaParcela);
// --- Notificaciones del Administrador (HU-2, HU-7, HU-10) ---
app.get('/api/notificaciones', mainController_1.listarNotificaciones);
app.patch('/api/notificaciones/:id/leer', mainController_1.marcarNotificacionLeida);
app.post('/api/notificaciones/leer-todas', mainController_1.marcarTodasNotificacionesLeidas);
// --- Health Check y Estado de Base de Datos ---
app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', rancho: 'La Aldea', timestamp: new Date() });
});
app.get('/api/db-status', async (_req, res) => {
    const resultado = await (0, db_1.probarConexionDB)();
    if (resultado.ok) {
        res.json({ status: 'ok', conectado: true, mensaje: resultado.mensaje, detalles: resultado.detalles });
    }
    else {
        res.status(500).json({ status: 'error', conectado: false, error: resultado.mensaje, detalles: resultado.detalles });
    }
});
app.post('/api/db/sincronizar', async (_req, res) => {
    try {
        await (0, postgresSync_1.sincronizarEstadoAPostgres)(store_1.store.getState());
        res.json({ status: 'ok', mensaje: 'Datos sincronizados exitosamente con PostgreSQL.' });
    }
    catch (error) {
        res.status(500).json({ status: 'error', error: error.message });
    }
});
app.listen(PORT, async () => {
    console.log(`=========================================`);
    console.log(`  SGA La Aldea - Backend Activo`);
    console.log(`  URL: http://localhost:${PORT}`);
    console.log(`-----------------------------------------`);
    const dbStatus = await (0, db_1.probarConexionDB)();
    if (dbStatus.ok) {
        console.log(`   Base de Datos: CONECTADA (${process.env.DB_NAME || 'sga_la_aldea'})`);
        console.log(`     ${dbStatus.mensaje}`);
        // 1. Inicializar tablas si no existen
        const esquemaOk = await (0, postgresSync_1.inicializarEsquemaPostgres)();
        if (esquemaOk) {
            // 2. Cargar datos existentes desde PostgreSQL o volcar los iniciales
            const datosPostgres = await (0, postgresSync_1.cargarEstadoDesdePostgres)();
            if (datosPostgres && Object.keys(datosPostgres).length > 0) {
                store_1.store.actualizarDesdePostgres(datosPostgres);
                console.log(`   Se sincronizaron los datos desde PostgreSQL hacia la memoria.`);
            }
            else {
                console.log(`  Base de datos vacía o recién inicializada: volcando datos a PostgreSQL...`);
                await (0, postgresSync_1.sincronizarEstadoAPostgres)(store_1.store.getState());
                console.log(`   Datos volcados exitosamente en las tablas de PostgreSQL.`);
            }
        }
    }
    else {
        console.log(`  Base de Datos: NO CONECTADA`);
        console.log(`     Error: ${dbStatus.mensaje}`);
        if (dbStatus.detalles?.sugerencia) {
            console.log(` Sugerencia: ${dbStatus.detalles.sugerencia}`);
        }
    }
    console.log(`=========================================`);
});
//# sourceMappingURL=index.js.map