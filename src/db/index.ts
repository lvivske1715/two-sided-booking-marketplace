import "server-only";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { getEnv } from "@/lib/env";
import * as schema from "./schema";

export type Database = NodePgDatabase<typeof schema> & { $client: Pool };

const globalForDb = globalThis as typeof globalThis & { db?: Database };

export function getDb(): Database {
  if (!globalForDb.db) {
    const pool = new Pool({
      connectionString: getEnv().DATABASE_URL,
      connectionTimeoutMillis: 5_000,
    });
    pool.on("error", (error) => console.error("PostgreSQL pool error:", error));
    globalForDb.db = drizzle(pool, { schema, casing: "snake_case" });
  }
  return globalForDb.db;
}
