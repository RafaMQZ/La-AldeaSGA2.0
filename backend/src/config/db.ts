import dotenv from 'dotenv';

dotenv.config();

// Configuración de conexión para PostgreSQL (puerto por defecto 5432)
export const dbConfig = {
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
  database: process.env.DB_NAME || 'sga_la_aldea',
  port: Number(process.env.DB_PORT) || 5432,
  max: 10
};
