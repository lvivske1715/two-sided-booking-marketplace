import { sql } from "drizzle-orm";
import { connection } from "next/server";
import { getDb } from "@/db";

export async function GET() {
  await connection();

  try {
    await getDb().execute(sql`select 1`);
    return Response.json({ status: "ok", database: "up" });
  } catch (error) {
    console.error("Health check failed:", error);
    return Response.json({ status: "error", database: "down" }, { status: 503 });
  }
}
