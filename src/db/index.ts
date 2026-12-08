import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.ts';

declare global {
  var _postgresPool: Pool | undefined;
}

function normalizeDatabaseUrl(rawUrl: string): {
  connectionString: string;
  isNeonHost: boolean;
  hasExplicitSslMode: boolean;
} {
  try {
    const parsed = new URL(rawUrl);
    const isNeonHost = parsed.hostname.endsWith('.neon.tech');
    const sslMode = parsed.searchParams.get('sslmode');
    if (isNeonHost && sslMode === 'require' && !parsed.searchParams.has('uselibpqcompat')) {
      parsed.searchParams.set('sslmode', 'verify-full');
    }
    return {
      connectionString: parsed.toString(),
      isNeonHost,
      hasExplicitSslMode: parsed.searchParams.has('sslmode'),
    };
  } catch {
    return {
      connectionString: rawUrl,
      isNeonHost: rawUrl.includes('.neon.tech'),
      hasExplicitSslMode: rawUrl.includes('sslmode='),
    };
  }
}

export const createPool = () => {
  if (!global._postgresPool) {
    const sslFlag =
      process.env.SQL_SSL === 'true' || process.env.PGSSLMODE === 'require';
    const parsedPort = process.env.SQL_PORT ? Number(process.env.SQL_PORT) : undefined;
    const rawDatabaseUrl = process.env.DATABASE_URL;

    let connectionConfig: ConstructorParameters<typeof Pool>[0];
    if (rawDatabaseUrl) {
      const normalized = normalizeDatabaseUrl(rawDatabaseUrl);
      connectionConfig = {
        connectionString: normalized.connectionString,
        ...(!normalized.hasExplicitSslMode && (sslFlag || normalized.isNeonHost)
          ? { ssl: normalized.isNeonHost ? true : { rejectUnauthorized: false } }
          : {}),
      };
    } else {
      const isNeonHost = Boolean(process.env.SQL_HOST?.endsWith('.neon.tech'));
      connectionConfig = {
        host: process.env.SQL_HOST,
        ...(parsedPort && Number.isInteger(parsedPort) && parsedPort > 0
          ? { port: parsedPort }
          : {}),
        user: process.env.SQL_USER,
        password: process.env.SQL_PASSWORD,
        database: process.env.SQL_DB_NAME,
        ...(sslFlag || isNeonHost
          ? { ssl: isNeonHost ? true : { rejectUnauthorized: false } }
          : {}),
      };
    }

    global._postgresPool = new Pool({
      ...connectionConfig,
      max: 10,
      connectionTimeoutMillis: 15000,
    });

    global._postgresPool.on('error', (err) => {
      console.error('Unexpected error on idle SQL pool client:', err);
    });
  }
  return global._postgresPool;
};

const pool = createPool();
export const db = drizzle(pool, { schema });

export async function closePool(): Promise<void> {
  if (global._postgresPool) {
    const activePool = global._postgresPool;
    global._postgresPool = undefined;
    await activePool.end();
  }
}
