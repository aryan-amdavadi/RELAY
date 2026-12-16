import { rm } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";
export default async function cleanup() {
  const id = z.uuid().parse(process.env.RELAY_E2E_VAULT);
  await rm(join(process.cwd(), ".relay", "test-" + id), { recursive: true, force: true });
}
