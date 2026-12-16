import { readFileSync } from "node:fs";
import { join } from "node:path";

export const directory = join(process.cwd(), ".relay");
export function key(name: string) {
  return readFileSync(join(directory, name), "utf8").trim();
}
export function connection(target = process.env.RELAY_TARGET ?? "dev") {
  if (target !== "dev" && target !== "test") throw Error("Invalid local database target");
  if ((process.env.NODE_ENV === "test" || process.env.CI) && target !== "test")
    throw Error("Test database required");
  return {
    host: "127.0.0.1",
    port: target === "dev" ? 55432 : 55433,
    user: "relay_" + target,
    database: "relay_" + target,
    password: key(target),
    max: 8,
    connectionTimeoutMillis: 3000,
    idleTimeoutMillis: 10000,
    allowExitOnIdle: true,
  };
}
