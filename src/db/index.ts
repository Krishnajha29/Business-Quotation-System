import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.ts';
import { resolveSqlHost } from './hostResolver.ts';

// Function to create a new connection pool based on the Object Method
export const createPool = () => {
  const host = resolveSqlHost(process.env.SQL_HOST);
  const user = process.env.SQL_USER;
  const password = process.env.SQL_PASSWORD;
  const database = process.env.SQL_DB_NAME;

  if (!host || !user || !password || !database) {
    console.warn("SQL database environment variables are not fully set yet. Pool initialization deferred.");
  }

  return new Pool({
    host: host,
    user: user,
    password: password,
    database: database,
    connectionTimeoutMillis: 15000,
  });
};

const pool = createPool();

pool.on('error', (err) => {
  console.error('Unexpected error on idle SQL pool client:', err);
});

export const db = drizzle(pool, { schema });
