import { defineConfig } from 'drizzle-kit';
import * as dotenv from 'dotenv';

dotenv.config();

function normalizeDrizzleUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    if (
      parsed.hostname.endsWith('.neon.tech') &&
      parsed.searchParams.get('sslmode') === 'require' &&
      !parsed.searchParams.has('uselibpqcompat')
    ) {
      parsed.searchParams.set('sslmode', 'verify-full');
    }
    return parsed.toString();
  } catch {
    return rawUrl;
  }
}

const rawDatabaseUrl = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
const databaseUrl = rawDatabaseUrl ? normalizeDrizzleUrl(rawDatabaseUrl) : undefined;
const sqlHost = process.env.SQL_HOST;
const sqlDbName = process.env.SQL_DB_NAME;
const user = process.env.SQL_ADMIN_USER || process.env.SQL_USER;
const password = process.env.SQL_ADMIN_PASSWORD || process.env.SQL_PASSWORD;
const sqlPort = process.env.SQL_PORT ? Number(process.env.SQL_PORT) : undefined;
const isNeonHost = Boolean(sqlHost?.endsWith('.neon.tech'));
const sslEnabled =
  process.env.SQL_SSL === 'true' || process.env.PGSSLMODE === 'require' || isNeonHost;

if (!databaseUrl) {
  if (!sqlHost) {
    throw new Error('SQL_HOST (or DATABASE_URL) must be set in environment variables.');
  }
  if (!sqlDbName) {
    throw new Error('SQL_DB_NAME (or DATABASE_URL) must be set in environment variables.');
  }
  if (!user) {
    throw new Error('SQL_ADMIN_USER (or SQL_USER) must be set in environment variables.');
  }
  if (!password) {
    throw new Error('SQL_ADMIN_PASSWORD (or SQL_PASSWORD) must be set in environment variables.');
  }
}

export default defineConfig({
  schema: './src/db/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  schemaFilter: ['public'],
  dbCredentials: databaseUrl
    ? {
        url: databaseUrl,
      }
    : {
        host: sqlHost!,
        ...(sqlPort && Number.isInteger(sqlPort) && sqlPort > 0 ? { port: sqlPort } : {}),
        user: user!,
        password: password!,
        database: sqlDbName!,
        ssl: sslEnabled ? (isNeonHost ? true : { rejectUnauthorized: false }) : false,
      },
  verbose: true,
});
