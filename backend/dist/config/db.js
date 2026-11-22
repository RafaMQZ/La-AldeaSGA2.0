"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.pool = void 0;
exports.probarConexionDB = probarConexionDB;
const pg_1 = require("pg");
const path_1 = __importDefault(require("path"));
const dotenv_1 = __importDefault(require("dotenv"));
// Cargar variables de entorno asegurando la ruta exacta tanto en desarrollo como en producción
dotenv_1.default.config({ path: path_1.default.resolve(__dirname, '../../.env') });
dotenv_1.default.config({ path: path_1.default.resolve(__dirname, '../../../.env') });
dotenv_1.default.config();
const dbHost = process.env.DB_HOST || '127.0.0.1';
const dbUser = process.env.DB_USER || 'postgres';
const dbPassword = process.env.DB_PASSWORD ?? '';
const dbName = process.env.DB_NAME || 'sga_la_aldea';
const dbPort = Number(process.env.DB_PORT) || 5432;
// Pool de conexiones para PostgreSQL
exports.pool = new pg_1.Pool({
    host: dbHost,
    user: dbUser,
    password: dbPassword,
    database: dbName,
    port: dbPort,
    max: 10,
    connectionTimeoutMillis: 5000
});
/**
 * Prueba la conexión a PostgreSQL haciendo una consulta rápida
 */
async function probarConexionDB() {
    try {
        const client = await exports.pool.connect();
        const res = await client.query('SELECT NOW() as fecha_servidor, current_database() as db_actual');
        client.release();
        return {
            ok: true,
            mensaje: `Conectado exitosamente a PostgreSQL (BD: ${res.rows[0].db_actual})`,
            detalles: {
                fecha_servidor: res.rows[0].fecha_servidor,
                db: res.rows[0].db_actual,
                host: dbHost,
                user: dbUser
            }
        };
    }
    catch (error) {
        let sugerencia = '';
        const passInfo = dbPassword ? `[Detectada: ${dbPassword.length} caracteres]` : '[VACÍA / NO DETECTADA]';
        if (error.code === 'ECONNREFUSED') {
            sugerencia = `No se pudo conectar a ${dbHost}:${dbPort}. Asegúrate de que el servicio de PostgreSQL esté iniciado.`;
        }
        else if (error.code === '28P01') {
            sugerencia = `Contraseña rechazada por PostgreSQL para el usuario "${dbUser}" con password ${passInfo}. Si en pgAdmin puedes entrar, ejecuta: ALTER USER ${dbUser} WITH PASSWORD '${dbPassword}';`;
        }
        else if (error.code === '3D000') {
            sugerencia = `La base de datos "${dbName}" no existe en PostgreSQL. Créala en pgAdmin ejecutando: CREATE DATABASE ${dbName};`;
        }
        return {
            ok: false,
            mensaje: error.message,
            detalles: {
                codigo: error.code,
                host: dbHost,
                port: dbPort,
                user: dbUser,
                password_longitud: dbPassword.length,
                sugerencia: sugerencia || 'Revisa host, puerto, usuario y contraseña.'
            }
        };
    }
}
//# sourceMappingURL=db.js.map