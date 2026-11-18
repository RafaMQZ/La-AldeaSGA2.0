import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import {
  listarUsuarios,
  crearUsuario,
  loginUsuario,
  actualizarEstadoUsuario,
  obtenerRedHidraulica,
  guardarRedHidraulica,
  cambiarEstadoValvula,
  sincronizarCambiosValvulasOffline,
  listarHistorialRiego,
  obtenerRutaAgua,
  listarEgresos,
  crearEgreso,
  actualizarNotaCompra,
  listarVentas,
  crearVenta,
  actualizarNotaVenta,
  listarDeudasClientes,
  registrarAbono,
  consultarTransacciones,
  compararPreciosProducto,
  listarActividades,
  registrarActividad,
  sincronizarActividadesOffline,
  obtenerReporteDiarioActividades,
  configurarYGenerarReporteDiario,
  listarParcelas,
  crearParcela,
  registrarCultivoParcela,
  agregarNotaParcela,
  listarNotificaciones,
  marcarNotificacionLeida,
  marcarTodasNotificacionesLeidas
} from './controllers/mainController';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));
app.use(express.static(path.join(__dirname, '../public')));

// --- HU-1: Usuarios y Roles ---
app.get('/api/usuarios', listarUsuarios);
app.post('/api/usuarios', crearUsuario);
app.post('/api/auth/login', loginUsuario);
app.patch('/api/usuarios/:id', actualizarEstadoUsuario);

// --- HU-2, HU-3, HU-4: Mapa Hidráulico, Válvulas, Historial de Riego y Rutas ---
app.get('/api/agua/obtener-red', obtenerRedHidraulica);
app.post('/api/agua/guardar-red', guardarRedHidraulica);
app.post('/api/agua/calcular-ruta', obtenerRutaAgua);
app.post('/api/agua/valvulas/cambio', cambiarEstadoValvula);
app.post('/api/agua/valvulas/sincronizar', sincronizarCambiosValvulasOffline);
app.get('/api/agua/historial-riego', listarHistorialRiego);

// --- HU-8, HU-9: Compras / Egresos ---
app.get('/api/egresos', listarEgresos);
app.post('/api/egresos', crearEgreso);
app.patch('/api/egresos/:id/nota', actualizarNotaCompra);

// --- HU-7, HU-9: Ventas y Deudas de Clientes ---
app.get('/api/ventas', listarVentas);
app.post('/api/ventas', crearVenta);
app.patch('/api/ventas/:id/nota', actualizarNotaVenta);
app.get('/api/clientes/deudas', listarDeudasClientes);

// --- HU-7, HU-8: Abonos ---
app.post('/api/abonos', registrarAbono);

// --- HU-5: Reportes de Transacciones ---
app.get('/api/transacciones', consultarTransacciones);

// --- HU-6: Comparador de Precios por Producto ---
app.get('/api/precios/comparar', compararPreciosProducto);

// --- HU-10, HU-11: Actividades, Sincronización Offline y Reporte Diario ---
app.get('/api/actividades', listarActividades);
app.post('/api/actividades', registrarActividad);
app.post('/api/actividades/sincronizar', sincronizarActividadesOffline);
app.get('/api/actividades/reporte-diario', obtenerReporteDiarioActividades);
app.post('/api/actividades/reporte-diario/generar', configurarYGenerarReporteDiario);

// --- HU-12, HU-13: Parcelas, Cultivos e Historial y Notas de Parcelas ---
app.get('/api/parcelas', listarParcelas);
app.post('/api/parcelas', crearParcela);
app.post('/api/parcelas/:id/cultivos', registrarCultivoParcela);
app.post('/api/parcelas/:id/notas', agregarNotaParcela);

// --- Notificaciones del Administrador (HU-2, HU-7, HU-10) ---
app.get('/api/notificaciones', listarNotificaciones);
app.patch('/api/notificaciones/:id/leer', marcarNotificacionLeida);
app.post('/api/notificaciones/leer-todas', marcarTodasNotificacionesLeidas);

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
