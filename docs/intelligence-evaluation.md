# Intelligence evaluation

Run `pnpm intelligence:eval` without credentials. Use `pnpm test:security` after test migrations. CI sets test mode and disables external processing. The authenticated /intelligence-lab page accepts only a fixed case selector. The fixture catalog and lab records never enter an organization. The CLI uses a referenced watchdog and a failing default exit code until all cases finish.

## Observations

| Set | Cases | Correct annotated fields | Missing expected fields | Grounded spans |
|---|---:|---:|---:|---:|
| Development v1 | 15 | 26 / 26 | 0 | 38 / 38 |
| Held-out v1 | 6 | 12 / 12 | 0 | 11 / 11 |

Each checked attribute compares directly to a predetermined expectation. A missing value counts as abstention when the expected value is present. Explicit unknown expectations count only for that annotated field. Grounding compares every deterministic evidence slice to its exact original substring. The suite covers number scales, units, ranges, per-unit base, deadlines, negative and conditional text, unsupported categories, mixed scripts, multiple items, injection and sensitive fields. Time is fixed at 2026-12-01 UTC. The held-out module is outside the application and prompts. The first development run caught a skipped shirt quantity. The parser was corrected and expectations preserved.

Six scripted cases passed. They require agreement or conflict without writes, preservation of supplier outsourcing, timeout, invalid response rejection, exhausted allowance and injection rejection. Lab budget arithmetic is isolated. PostgreSQL tests separately exercise actual reservation races and rollback. An early CLI exit originally skipped the timeout and later assertions. The repaired CLI prints the final syntheticCases and retrieval metrics before success. These metrics establish behavior on small controlled examples only. No live inference or quality estimate is available.

## Retrieval

The isolated VDP example has six rows. Four are visible, including three relevant descriptions with varying evidence and restrictions. Unpublished and suspended rows are excluded. Precision divides relevant results by returned results. Recall divides relevant results by all three relevant visible rows. At the 25-result limit, literal process-label lookup returned one of three (precision 1, recall 1/3). Alias expansion returned three of three (precision 1, recall 1). This measures a small in-memory fixture comparison. SQL publication filtering, alias search and withdrawal are checked separately in PostgreSQL and browsers. No feasibility or provider quality claim follows. In-memory vector tests cover normalization, invalid vectors and mismatched spaces only.
