import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
const run = (...args) =>
  spawnSync(process.execPath, ["scripts/checkpoint.mjs", ...args], { encoding: "utf8" });
test("a mandatory failure preserves status and prevents later execution", () => {
  const r = run(
    "node",
    "-e",
    "process.exit(0)",
    "::",
    "node",
    "-e",
    "process.exit(37)",
    "::",
    "node",
    "-e",
    "console.log('should never run')",
  );
  assert.equal(r.status, 37);
  assert.match(r.stdout, /\[ok\]/);
  assert.doesNotMatch(r.stdout, /should never run|exited successfully/);
});
test("empty and unavailable commands fail closed", () => {
  assert.equal(run().status, 64);
  assert.equal(run("missing-relay-fixture-executable").status, 127);
  assert.equal(run("node", "--version", "::").status, 64);
  assert.equal(run("node", "--version").status, 0);
});
