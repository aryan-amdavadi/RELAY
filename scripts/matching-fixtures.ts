import type { PoolClient } from "pg";
import { close, pool } from "../src/server/db";
import type { Context } from "../src/server/services/access";
import { spec } from "../src/domain/capabilities/schema";
import { summary, type Passport } from "../src/domain/suppliers/passport";
export const instant = { asOf: "2026-12-16T04:30:00.000Z", timeZone: "Asia/Kolkata" };
export function projection(
  name: string,
  product: string,
  process: string,
  max: string,
  limits = "",
): Passport {
  return {
    name,
    revision: 1,
    updated: instant.asOf,
    regions: [],
    contact: "",
    machines: [],
    description: "",
    claims: [
      {
        ...summary(
          spec.parse({
            name: process,
            unit: "boxes",
            products: product,
            support: "SUPPORTED",
            min: "10",
            max,
            exclusions: limits,
          }),
        ),
        observed: instant.asOf,
        expiry: null,
        availability: "Unknown",
        validThrough: instant.asOf,
        zone: "",
        evidence: [],
      },
    ],
  };
}
export async function isolated(run: (c: Context) => Promise<void>) {
  if (process.env.RELAY_TARGET !== "test") throw Error("Test target required");
  const db = await pool().connect();
  try {
    if ((await db.query("select current_database() n")).rows[0].n !== "relay_test") throw Error();
    await db.query("begin");
    for (const name of ["supplier", "passport", "match_run", "shortlist"])
      await db.query(
        "create temp table " + name + " (like public." + name + " including all) on commit drop",
      );
    const uid = crypto.randomUUID();
    await run({
      db,
      org: crypto.randomUUID(),
      uid,
      sid: "fixture",
      role: "OWNER",
      email: "synthetic@example.test",
      name: "Offline",
      personal: true,
      verified: true,
    });
  } finally {
    await db.query("rollback");
    db.release();
    await close();
  }
}
export async function insert(db: PoolClient, id: string, v: Passport, status = "PUBLISHED") {
  await db.query(
    `insert into supplier(id,org,name,category,areas,managed,lifecycle,"optIn",private,published) values ($1,$1,$2,'Synthetic','{}',true,$3,true,false,1)`,
    [id, v.name, status],
  );
  await db.query(
    `insert into passport(id,org,profile,version,snapshot,"publicView") values ($1,$1,$1,1,'{}',$2)`,
    [id, v],
  );
}
