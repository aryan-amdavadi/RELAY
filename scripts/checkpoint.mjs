import { spawnSync } from "node:child_process";
import { constants } from "node:os";

// Each command is an argv array, never a shell expression.
const jobs = [[]];
for (const arg of process.argv.slice(2)) {
  if (arg === "::") jobs.push([]);
  else jobs.at(-1).push(arg);
}
if (jobs.some((job) => !job[0])) {
  console.error("Supply mandatory checks separated by ::");
  process.exit(64);
}
for (const [program, ...args] of jobs) {
  const label = [program, ...args].join(" ");
  console.log("[check]", label);
  const result = spawnSync(program, args, { stdio: "inherit", shell: false });
  const status = result.status ?? (result.signal ? 128 + constants.signals[result.signal] : 127);
  if (status !== 0) {
    console.error("[failed]", label, status);
    process.exit(status);
  }
  console.log("[ok]", label);
}
console.log("All requested commands exited successfully.");
