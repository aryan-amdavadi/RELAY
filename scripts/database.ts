import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync, existsSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { join } from "node:path";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import { directory, connection, key } from "../src/server/db/config";

const command = process.argv[2];
function run(bin: string, args: string[], env: Partial<NodeJS.ProcessEnv> = {}) {
  const r = spawnSync(bin, args, { env: { ...process.env, ...env }, stdio: "ignore", timeout: 120000 });
  if (r.status !== 0)
    throw Error(bin + " " + args[0] + " failed. Check local tooling and port availability.");
}
function keys() {
  mkdirSync(directory, { mode: 0o700, recursive: true });
  for (const name of ["dev", "test", "auth-dev", "auth-test"]) {
    const file = join(directory, name);
    if (!existsSync(file))
      writeFileSync(file, randomBytes(48).toString("hex") + "\n", { flag: "wx", mode: 0o600 });
  }
}
function infrastructure() {
  keys();
  const marker = join(directory, "native");
  const native =
    existsSync(marker) ||
    process.env.RELAY_NATIVE === "1" ||
    spawnSync("docker", ["info"], { stdio: "ignore" }).status !== 0;
  if (!native || command === "compose-check") {
    run(
      "docker",
      [
        "compose",
        ...(command === "up"
          ? ["up", "-d", "--wait"]
          : command === "down"
            ? ["down"]
            : ["config", "--quiet"]),
      ],
      { RELAY_DEV_KEY: key("dev"), RELAY_TEST_KEY: key("test") },
    );
    return;
  }
  if (command === "up" && !existsSync(marker)) writeFileSync(marker, "local", { flag: "wx" });
  for (const target of ["dev", "test"]) {
    const { port, user, database, password } = connection(target);
    const data = join(directory, "pg-" + target);
    const running = () => spawnSync("pg_ctl", ["-D", data, "status"], { stdio: "ignore" }).status === 0;
    if (command === "down") {
      if (running()) run("pg_ctl", ["-D", data, "stop", "-m", "fast"]);
      continue;
    }
    if (!existsSync(join(data, "PG_VERSION")))
      run("initdb", [
        "-D",
        data,
        "-U",
        user,
        "--pwfile=" + join(directory, target),
        "-A",
        "scram-sha-256",
        "-E",
        "UTF8",
        "--locale=C",
      ]);
    if (!running())
      run("pg_ctl", [
        "-D",
        data,
        "-l",
        join(directory, target + ".log"),
        "-o",
        "-h 127.0.0.1 -p " +
          port +
          " -k '' -c log_min_error_statement=panic -c log_parameter_max_length_on_error=0",
        "-w",
        "start",
      ]);
    const args = ["-h", "127.0.0.1", "-p", String(port), "-U", user];
    const env = { ...process.env, PGPASSWORD: password };
    const probe = spawnSync("psql", [...args, "-X", "-d", database, "-c", "SELECT 1"], {
      env,
      stdio: "ignore",
    });
    if (probe.status !== 0) run("createdb", [...args, database], env);
  }
}
async function main() {
  if (command === "keys") return keys();
  if (["up", "down", "compose-check"].includes(command)) return infrastructure();
  const config = connection();
  const pool = new Pool(config);
  try {
    const result = await pool.query("select current_database() as db,current_user as role");
    if (result.rows[0].db !== config.database || result.rows[0].role !== config.user) throw Error();
    if (command === "moderator") {
      const [email, id] = process.argv.slice(3);
      if (!/^[-a-z0-9.+_]+@example\.test$/.test(email) || !/^[-0-9a-f]{36}$/.test(id)) throw Error();
      const r = await pool.query(
        `insert into review_grant(org,profile,uid,scope) select p.org,p.id,u.id,'moderate' from "user" u cross join supplier p where u.email=$1 and u."emailVerified" and p.id=$2 and p.managed and not exists(select 1 from membership m where m.org=p.org and m.uid=u.id) on conflict do nothing`,
        [email, id],
      );
      if (!r.rowCount) throw Error();
    } else if (command === "assign") {
      const [email, id] = process.argv.slice(3);
      if (!/^[-a-z0-9.+_]+@example\.test$/.test(email) || !/^[-0-9a-f]{36}$/.test(id)) throw Error();
      const r = await pool.query(
        `insert into review_grant(org,profile,uid,scope) select k.org,k.profile,u.id,'proof:'||e.id from "user" u cross join evidence e join capability k on e.org=k.org and k.id=e.capability where u.email=$1 and u."emailVerified" and e.id=$2 and not exists(select 1 from membership m where m.org=k.org and m.uid=u.id) on conflict do nothing`,
        [email, id],
      );
      if (!r.rowCount) throw Error();
    } else if (command === "verify") {
      const email = process.argv[3]?.toLowerCase();
      if (!email || !/^[-a-z0-9.+_]+@example\.test$/.test(email)) throw Error();
      const r = await pool.query('update "user" set "emailVerified"=true where email=$1', [email]);
      if (!r.rowCount) throw Error();
    } else if (command === "migrate")
      await migrate(drizzle(pool), { migrationsFolder: "src/server/db/migrations" });
    else if (command !== "check") throw Error();
    console.info(config.database, command, "OK");
  } finally {
    await pool.end();
  }
}
main().catch((error) => {
  console.error(
    command === "up" && error instanceof Error
      ? error.message
      : "Local database command failed. Verify setup and target.",
  );
  process.exitCode = 1;
});
