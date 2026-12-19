# Validation

Follow [local development](local-development.md) for database setup. Run from the project root.

```sh
pnpm exec playwright install --only-shell chromium
pnpm lint
pnpm typecheck
pnpm test
pnpm test:integration
pnpm build
pnpm test:e2e
```

For the extended run install WebKit with `pnpm exec playwright install webkit` and run `RELAY_WEBKIT=1 pnpm test:e2e`. Production test servers bind to loopback ports 3191, 3193 and 3194. They select relay_test. Keep browser traces off and only use generated fixture accounts.

The integration suite covers database identity, empty migrations, rollback, registration, session expiration and revocation, origin rejection, throttling, deletion, workspace membership, invitation races, private and shared authorization, exports, counts, revisions, conflicts, pagination and capability evidence. The restart test terminates only its own child Next.js server and checks the session and draft against a new process.

CI uses a disposable PostgreSQL 17 service with synthetic test-only trust authentication on loopback. It installs the frozen lockfile, prepares keys, migrates, checks the database, lints, checks types, runs both Vitest suites, builds and exercises Chromium. No hosted execution is claimed.

Phase 04 adds an upgrade fixture, role escalation and revocation cases, graph constraints, planning conflicts, synthetic PNG validation, download checks, scoped review and moderation, transactional rollback, private field filtering, stable search pagination and immediate withdrawal. Playwright uses a random run-specific directory under ignored .relay and cleans only its own test files. The optional WebKit project exercises guest intent, authenticated workspaces and the supplier journey. Chromium also restarts the application during buyer draft and supplier onboarding recovery. See [benchmark instructions](supplier-performance.md).
## Phase 05

Run `node --test scripts/checkpoint.test.mjs`, `pnpm intelligence:eval` and `pnpm test:security` with the standard suite. Ensure the evaluation prints the six synthetic cases and both retrieval summaries. The security command reruns selected tests, so do not add them to totals. Run `pnpm intelligence:bench` only with the migrated local test database. See [metrics](intelligence-evaluation.md), [benchmark](intelligence-performance.md) and [full results](phase-05.md). CI explicitly disables external models. No real credentials or browser traces are needed.

## Phase 06

See [matching validation](matching.md) for commands, benchmarks, the supplied corpus and independent cases. CI now also runs `pnpm matching:eval`. The security subset includes matching. Playwright uses one worker because publication and withdrawal change the shared eligibility set and must invalidate concurrent comparisons. Chromium desktop and mobile emulation check keyboard comparison, server error recovery, reload, a new production server process, test-only database withdrawal and rerun. A separate supplier test exercises withdrawal through the actual portal. WebKit runs the existing four-file subset including the matching entry point. Browser fixtures use only synthetic test data. Never run these fixtures against real workspaces.
## Phase 07

With both local databases available and migrated, run the [complete gate](phase-07.md). The security subset overlaps the main suites. Run `pnpm scout:eval` for [acceptance coverage](scout-evaluation.md) and `pnpm scout:bench` for [performance](scout-performance.md). Both refuse the development target. The restart test now includes WebKit when RELAY_WEBKIT=1. It uses two sessions, two synthetic suppliers, one confirmed revision, approved deliveries, draft recovery, response comparison and an actual application process restart. The local workflow definition includes Scout evaluation. A local gate cannot establish hosted CI results.

## Phase 08

Use the [offer validation commands](offer-intelligence.md). The supplied synthetic JSON, separately labeled holdout and browser workflows are distinct. The security subset overlaps the regular unit and integration suites. The browser restart path now saves, submits, corrects and reopens terms across three production server processes. Enable the optional Firefox restart project with RELAY_FIREFOX=1 and the existing extended WebKit selection with RELAY_WEBKIT=1. Use only synthetic local data.

## Coalition validation

Use `pnpm coalition:eval` against the local test database after migrations. The synthetic dataset maps named variations to typed inputs, then checks expectations after evaluation. The independent holdouts in `src/domain/coalition/holdouts.test.ts` include direct integer enumeration. Security checks include the new unit and PostgreSQL projections. Set RELAY_WEBKIT and RELAY_FIREFOX to 1 for the optional restart projects. `pnpm coalition:bench`, `pnpm matching:bench` and `pnpm offers:bench` exercise the bounded engine and synthetic database fixtures. See [measured limits](coalition.md).

## Fulfillment simulation

Run `pnpm simulation:eval` against the isolated test database. The fixture copy is `tests/fixtures/simulation-cases.json`. Independent oracle checks live under `src/domain/simulation`. PostgreSQL authorization and race tests are also in `pnpm test:security`. After building, use `RELAY_WEBKIT=1 RELAY_FIREFOX=1 pnpm test:e2e` for the supported browser matrix. Use `pnpm simulation:bench` and `pnpm offers:bench` separately for timings. See [validation details](simulation.md).

## Alternative Finder

Use the isolated test database for `pnpm alternatives:eval` and `pnpm alternatives:bench`. The evaluation is part of CI. Restart journeys exercise the buyer workspace and recovery across four projects. See [workloads and measured results](alternatives.md#performance-evidence).

## Negotiation

Run `pnpm negotiation:eval` against the isolated test database and `pnpm negotiation:bench` separately for timing. The [operating guide](negotiation.md) explains the 80 families, regression counts and limits. Security reruns overlap the unit and database suites. Browser coverage uses a synthetic delivered inquiry and never delivers a negotiation.
