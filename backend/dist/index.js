"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const dotenv_1 = __importDefault(require("dotenv"));
const path_1 = __importDefault(require("path"));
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
// --- Health Check ---
app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', rancho: 'La Aldea', timestamp: new Date() });
});
app.listen(PORT, () => {
    console.log(`=========================================`);
    console.log(`  SGA La Aldea - Backend Activo`);
    console.log(`  URL: http://localhost:${PORT}`);
    console.log(`=========================================`);
});
//# sourceMappingURL=index.js.map