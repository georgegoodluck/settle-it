import { attachDatabasePool } from "@vercel/functions";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

export type Db = NodePgDatabase<typeof schema>;
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

export function connect(url: string, max = 10) {
  // pg already checks the certificate for "require", but warns that this will change. Say it outright.
  const connectionString = url.replace(
    /sslmode=(prefer|require|verify-ca)\b/,
    "sslmode=verify-full",
  );
  const pool = new Pool({ connectionString, max, idleTimeoutMillis: 5_000 });
  // An idle connection can be dropped by the server. Without a listener that would crash Node.
  pool.on("error", (error) => console.error("Idle database connection failed", error.message));
  return { pool, db: drizzle(pool, { schema, casing: "snake_case" }) as Db };
}

// Kept on globalThis so hot reloads in development reuse the pool.
const store = globalThis as unknown as { settleDb?: Db };

/** Connects on first use, so building the app does not need a database. */
export function getDb(): Db {
  if (!store.settleDb) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL is not set");
    const { pool, db } = connect(url);
    attachDatabasePool(pool);
    store.settleDb = db;
  }
  return store.settleDb;
}
