import "server-only";
import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { connection } from "./config";

const globalDb = globalThis as typeof globalThis & { relayPool?: Pool };
export function pool() {
  if (!globalDb.relayPool) {
    const client = new Pool(connection());
    client.on("error", () => console.error("Idle database connection interrupted"));
    globalDb.relayPool = client;
  }
  return globalDb.relayPool;
}
export const database = () => drizzle(pool());
export async function close() {
  await globalDb.relayPool?.end();
  delete globalDb.relayPool;
}
