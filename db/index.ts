import { drizzle } from "drizzle-orm/neon-http";
import { sql } from "drizzle-orm";
import * as schema from "./schema";

function createDb() {
  const connectionString = process.env.DATABASE_URL ?? process.env.POSTGRES_URL;
  if (!connectionString) {
    throw new Error("Set DATABASE_URL or POSTGRES_URL in Vercel Environment Variables.");
  }
  return drizzle(connectionString, { schema });
}

let db: ReturnType<typeof createDb> | undefined;
let schemaReady: Promise<void> | undefined;

export async function ensureDbSchema() {
  const database = getDb();
  schemaReady ??= (async () => {
    await database.execute(sql`
      CREATE TABLE IF NOT EXISTS portfolio_state (
        id integer PRIMARY KEY,
        content text NOT NULL,
        updated_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);
    await database.execute(sql`
      CREATE TABLE IF NOT EXISTS messages (
        id serial PRIMARY KEY,
        name text NOT NULL,
        email text NOT NULL,
        service text NOT NULL DEFAULT '',
        message text NOT NULL,
        status text NOT NULL DEFAULT 'new',
        created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);
    await database.execute(sql`
      CREATE TABLE IF NOT EXISTS page_views (
        id serial PRIMARY KEY,
        path text NOT NULL DEFAULT '/',
        created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);
  })();

  return schemaReady;
}

export function getDb() {
  db ??= createDb();
  return db;
}
