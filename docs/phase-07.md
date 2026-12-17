# RELAY Phase 07 · Scout completion record

## Executive summary

Scout supports private buyer-to-supplier inquiries on the internal marketplace. Buyers plan against confirmed requirements, control disclosure, approve a recipient-specific revision, dispatch, inspect answers and explicitly reevaluate the decision. Suppliers opt in, review, clarify, decline, save partial answers, submit or correct preliminary pricing and withdraw declarations. A follow-up always needs fresh approval. There is no offer ranking or binding action.

**IMPLEMENTED** · The [workflow and technical guide](scout.md) covers eligibility, coverage, RFQ fields, inquiry DNA, campaigns, disclosure, approval, supplier participation, inboxes, response provenance, quotation validation, contradictions, reevaluation, conversations, comparison, limits, internal delivery, notifications and authorized export.

**LOCALLY_VALIDATED** · The baseline was main at `67ae169`. The only pre-existing untracked entry was Phase 6/. The initial gate passed 206 unit, 66 integration and 37 browser tests along with the 89 + 31 overlapping security selection, runner checks, both earlier evaluations, lint, types and production build. No database reset occurred. The original four-question truncation omitted six mandatory references. Replacing that cap and preserving scoped grouping improved coverage from 39/45 to 45/45. At 10,000 publications, the paired full-start p95 fell from approximately 355 to 78 ms. The original 4,256 ms was not reproduced. A separate rerun gave 96.274 ms. The selective query became slower. [Performance and limits](scout-performance.md) includes the measurements and methods.

**SYNTHETICALLY_VALIDATED** · The [acceptance matrix](scout-evaluation.md) maps cases 01–45. The four-supplier lab created three threads, cancelled one, delivered two and prepared two follow-ups. It mapped 28/28 mandatory gaps and delivered 18 questions. The two answers resolved two capacity checks. One met demand. The eight disallowed dispatch attempts failed and both repeated sends returned existing receipts. No cross-workspace disclosure, duplicate logical delivery or automatic change to a confirmed constraint was observed in tested cases. No external AI or communication request was made and no provider cost was incurred.

**ARCHITECTURALLY_PREPARED** · A narrow provider interface separates the internal transaction and synthetic tests. **NOT_IMPLEMENTED** · External providers, an external transactional outbox, inquiry attachments, automated follow-ups, binding acceptance, commercial ranking and PostgreSQL RLS. Internal delivery is synchronous. An inbox record and receipt commit together. No RLS test was run. [Authorization](authorization.md), [database](database.md) and [privacy](privacy-and-security.md) explain current controls.

## Validation

| Check | Result |
|---|---|
| Frozen install, development and test migration and checks | Passed on local native PostgreSQL 14.23 |
| Disposable fresh installation and legacy upgrades | Ten migrations applied twice to an empty database. Verified 40 application tables and upgrades from 3, 5, 8 and 9 prior migrations, preserving the synthetic supplier. |
| Gate integrity | 2/2, including the deliberate exit-37 job and missing/empty commands |
| Lint and strict TypeScript | Passed |
| Unit and PostgreSQL suites | 217 and 88 passed |
| Phase 05 and Phase 06 | 38/38 interpretation checks, six synthetic cases, both retrieval summaries and 36 matching examples passed. All mandatory question references covered. |
| Security selection | 100 + 52 passed, already counted in the main suites |
| Scout lab | All assertions passed with zero fetch attempts |
| Production build | Passed locally using Next.js 16.5.2 |
| Playwright | 38 passed across 14 desktop Chromium, 14 mobile Chromium emulation and 10 WebKit journeys. Includes process restart, restricted access, comparison and three receipt assertions per project. |
| Total suite executions | 343 excluding runner tests, benchmarks, evaluations and overlapping security reruns. No final mandatory check blocked. |

Run the gate from the project root with local databases started. The runner stops on failure. The browser projects need installed Chromium and WebKit binaries.

```sh
RELAY_AI_ENABLED=false RELAY_WEBKIT=1 node scripts/checkpoint.mjs pnpm install --frozen-lockfile :: pnpm db:check :: pnpm db:migrate :: env RELAY_TARGET=test pnpm db:migrate :: env RELAY_TARGET=test pnpm db:check :: node --test scripts/checkpoint.test.mjs :: pnpm lint :: pnpm typecheck :: pnpm test :: pnpm test:integration :: pnpm intelligence:eval :: pnpm test:security :: pnpm matching:eval :: pnpm scout:eval :: pnpm build :: pnpm test:e2e
```

For local startup use Node 22.18 and pnpm 11.18. Keep external processing off.

```sh
pnpm install --frozen-lockfile
pnpm db:up
pnpm db:migrate
pnpm db:check
RELAY_TARGET=test pnpm db:migrate
pnpm scout:eval
RELAY_AI_ENABLED=false pnpm dev --hostname 127.0.0.1
```

Visit [registration](http://127.0.0.1:3000/sign-up) with fictional accounts. The lab rolls back its fixtures. It does not populate a development inbox. See the [walkthrough](scout.md) for an interactive journey.

## Limitations and launch prerequisites

**UNVERIFIED** · Hosted GitHub Actions, Docker runtime, Firefox, physical devices, assistive technology, sustained multi-instance load, independent security review and real supplier participation. Mobile tests use emulation. Local CI commands ran without triggering hosted CI.

Operational work remains for production authentication, email verification and recovery, secrets and key rotation, distributed abuse controls, backup and restoration, retention and deletion policies for both participants, private production storage and malware screening. Establish supplier verification, moderation, consent, complaint response, monitoring, notification operations and delivery failure procedures before a pilot. Any external integration would require independent provider, consent and delivery validation, production outbox processing where applicable, and explicit authorization. Live AI quality, data processing and billing reconciliation remain unverified.

One quote represents one order line. Publication data cannot prove all order-specific terms. Only supported checks can be reevaluated. Unknowns still block compatibility. Revisions bind to the matching state, so catalog changes can require replanning. One thread is allowed per confirmed revision and recipient. Text disclosure still requires care. Historical exports survive local deletion. Quotas are conservative application policies. No real response rate, external reliability, production readiness or commercial outcome is established.

The local evidence and explicit boundaries are available for Phase 08 planning after separate authorization. Phase 08 has not begun. No push, publication to an external service or deployment was performed. See [progress](progress.md) for the ordered implementation record. The post-commit handoff includes the final hash and checkpoint-by-checkpoint verification.
