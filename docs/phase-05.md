# RELAY Phase 05 completion report

## Outcome and baseline

Local intelligence and discovery are implemented. Buyers can review evidence, clarify terms, preview and adopt a revision, and find related published capabilities. Suppliers can inspect limitations and refine individual declarations. No automated matching, outreach, orders or quotation changes were introduced. Phase 06 remains unstarted.

Started on main at 9833ef2 with 27 application tables and five migrations. Frozen dependencies, local PostgreSQL, lint, strict TypeScript, 117 unit tests, 39 integration tests and production build passed. The first browser pass was 33/34. A pre-hydration selector change could leave the wrong workspace active. After disabling the static selector, the unchanged suite passed 34/34. The gate now runs separate argument arrays, stops on nonzero or missing executables and propagates status. Two deliberate failure tests passed. Staging and committing remain separate. See [checkpoint protocol](git-workflow.md).

## Product and code map

| Area | Implementation |
|---|---|
| src/domain/intelligence | Task contracts, mode decisions, privacy patterns, buyer and supplier interpretation, evidence, locks, reconciliation, registry, clarification and scenarios |
| src/server/intelligence | Gateway, external and fixture adapters, scoped analysis, cost accounting, usage, prompts, projections, SQL retrieval, embeddings and lab |
| src/features/intelligence and src/app | Copilots on authorized saved records, processing preview, concept search, /intelligence, /intelligence-lab and /api/intelligence |
| src/server/db and services | 30 tables, eight migrations, transactional access, policy, consent, private and approved projections, usage and exports |
| scripts, src/demo and tests | Offline evaluation, synthetic benchmark, migration, security, browser and restart checks |

The [architecture guide](intelligence-gateway.md) details deterministic, AI-assisted and hybrid modes, constraints, field provenance, UTF-16 evidence, correction precedence, capability conditions, multilingual patterns, versioned Intent and Capability DNA, retrieval strategies and the optional vector interface. The [buyer engine](intent-engine.md) and [supplier compiler](capability-compiler.md) retain their authority. Semantic relevance implies no confirmed commercial outcome. No real supplier verification occurred.

## Validation on local native PostgreSQL

| Check | Observed outcome |
|---|---|
| Frozen install, dev and test checks, migrations | Passed. Empty installation twice and upgrades from three and five migrations preserved the legacy supplier. |
| ESLint and strict TypeScript | Passed |
| Unit | 156 passed |
| PostgreSQL integration | 55 passed |
| Production Next.js build | Passed |
| Browser | 37 passed. Desktop Chromium 14, mobile Chromium emulation 14 and authenticated WebKit project 9. Includes original guest, workspace, consent, lab, supplier, discovery, withdrawal and restart paths. |
| Security subset | 39 unit and 21 integration passed, overlapping the above. Additional auth tests cover cross-origin and anonymous requests. |
| Evaluation | 26/26 development and 12/12 held-out expectations, 49 matching spans and six scripted cases. See [denominators and limitations](intelligence-evaluation.md). |
| Performance | Indexed single-result lookup at 10,000 synthetic claims measured 5.64 ms median and 5.91 ms p95. Broad search measured 409.92 and 418.88 ms. See [conditions and plan](intelligence-performance.md). |

The three main suites total 248 tests. The gate tests and evaluation are separate. Fixes during validation included the dashboard SQL alias, multi-item parsing, dashboard refresh race, lab selector, test signup pressure, route import resolution and premature CLI completion. All required local suites ran. Local Firefox was unavailable. Docker Compose, hosted CI, physical devices and assistive technology remain unverified.

## Processing and operational limits

No live AI requests, providers, credentials or external charges were used. OpenAI Responses request construction and parsing were tested with mocked transport. Synthetic and deterministic adapters were exercised locally. No other provider was tested. Provider billing and model quality remain unverified. Local PostgreSQL did not offer pgvector. Synthetic vector comparison passed in memory. No live embedding or vector-database retrieval was validated. RLS was neither enabled nor tested. See [database and deletion behavior](database.md), [authorization](authorization.md) and [privacy](privacy-and-security.md).

For local startup, use Node 22.18 and pnpm 11.18, run the frozen install, `pnpm db:up`, `pnpm db:migrate`, `pnpm db:check` and `pnpm dev --hostname 127.0.0.1`. Register a synthetic account at [local sign-up](http://127.0.0.1:3000/sign-up). Open Settings → Intelligence. No provider key is required. See [optional external setup](ai-provider-setup.md). The feature remains off by default.

Phase 06 planning can use the protected revision and publication interfaces. Production launch is blocked pending live email and recovery, managed secrets, distributed throttling, backup and recovery drills, retention and deletion controls, independent security assessment, private object storage, malware scanning and quarantine, evidence reconciliation, reviewer eligibility, independent verification and moderation operations, supplier consent rules, concurrent-load and accessibility testing. AI additionally needs live provider compatibility, approved data handling, credential rotation, distributed limits, usage reconciliation, real authorized evaluations, adversarial review and production index maintenance. Existing evidence file restrictions and conservative availability rules remain.

## Local checkpoint history

All checks below passed at their indicated scope. TS means strict TypeScript. A and B are separate repairs. The documentation commit is identified by `git log -1 --format=%h -- docs/phase-05.md` on handoff. The handoff gives its exact hash. No history was rewritten. There was no push, deployment or external publication.

| Checkpoint | Commit | Message | Functionality | Actual checks |
|---|---|---|---|---|
| 01 | 6bc2a96 | fix(workflow): enforce fail-closed checkpoint validation | Exit propagation and hydration fix | 2 gate tests and baseline rerun |
| 02 | 4fbc76a | chore(intelligence): establish phase architecture and contracts | Task envelopes and migration plan | 1 unit + TS |
| 03 | d30c978 | feat(intelligence): implement centralized intelligence gateway | Validation and normalized errors | 2 unit |
| 04 | e878a02 | feat(providers): introduce configurable AI provider adapters | OpenAI Responses, local and synthetic adapters | 3 unit + TS |
| 05 | 9f5d2cb | feat(privacy): implement intelligence consent and workspace policy | Consent, policy and schema | 4 integration, both migrations + TS |
| 06 | b789a13 | feat(routing): implement hybrid intelligence routing | Three modes and routing reasons | 4 unit |
| 07 | a8d8b56 | feat(intent): implement AI-assisted intent compilation | Review-only buyer drafts | 5 unit |
| 08 | 3b13771 | feat(capabilities): implement semantic capability compilation | Execution, conditions and limits | 6 unit |
| 09 | cfa74d5 | feat(provenance): implement evidence-grounded claim extraction | Exact UTF-16 quotation validation | 7 unit |
| 10 | 7ddbfc1 | feat(constraints): introduce deterministic constraint guardian | Immutable fact protections | 21 unit |
| 11 | 43b0933 | feat(intelligence): implement hybrid claim reconciliation | Six review outcomes | 22 unit |
| 12 | 8af6e4a | feat(language): expand multilingual procurement intelligence | Indian number scales and mixed phrases | 98 unit |
| 13 | 05e25c7 | feat(semantics): introduce versioned semantic concept registry | Canonical labels and relations | 29 unit |
| 14 | ac9d0a0 | feat(intent): implement versioned intent DNA | Private intent snapshots | 30 unit + 7 integration |
| 15 | 3c1b026 | feat(capabilities): implement versioned capability DNA | Separated publication view | 6 integration + TS |
| 16 | 2efba04 | feat(retrieval): implement semantic retrieval infrastructure | Full text and aliases | 31 unit + 4 integration |
| 17 | 66907cd | feat(embeddings): introduce optional embedding infrastructure | Local vector compatibility | 32 unit + TS |
| 18 | 9464195 | feat(discovery): implement hybrid semantic candidate retrieval | Current-publication retrieval | 18 integration + TS |
| 19 | 408a4ea | feat(clarification): introduce ambiguity intelligence | Priorities and deferral reasons | 33 unit + 10 integration |
| 20 | c62546b | feat(scenarios): implement counterfactual constraint exploration | Preview and explicit adoption | 34 unit + 6 integration |
| 21 | 82b444a | feat(copilot): build contextual procurement assistant | Buyer explanations and scenario UI | 34 unit + TS |
| 22 | 91f8020 | feat(copilot): build contextual supplier assistant | Supplier checklist and field saves | 19 integration + TS |
| 23 | 579cd10 | feat(security): introduce intelligence firewall and prompt registry | Task prompts and unsafe content filters | 35 unit + TS |
| 24 | 0d98c69 | feat(usage): implement AI cost accounting and budget enforcement | Concurrent ledger and holds | 36 unit + 8 integration + TS |
| 25 | 1274431 | feat(settings): build intelligence usage and privacy dashboard | Usage reporting and permissions | 9 integration + TS |
| 26 | 8f76450 | feat(reliability): implement bounded retries and intelligence caching | Authorized readings, retries and cache | 37 unit + 10 integration + TS |
| 27 | a41428a | feat(evaluation): introduce intelligence evaluation laboratory | Corpus, holdout and lab | 108 unit + TS, CLI field checks. Early exit repaired in B |
| 28 | b5c75af | test(security): validate AI privacy and adversarial boundaries | Adversarial checks, cost retention, CI | 39 unit, 21 security and 17 migration group checks + TS |
| 29 | b4745a6 | test(e2e): validate hybrid intelligence user journeys | Browser and autosave fixes | Build and 37 browser |
| 30 | 386ceb5 | perf(intelligence): benchmark semantic retrieval and processing | Synthetic plans and GIN index | 17 integration, migration, benchmark + TS |
| A | 180f518 | fix(api): preserve route imports in authentication integration tests | Consistent API imports and origin denial | 55 integration |
| B | 8b89d2a | fix(evaluation): wait for every synthetic gateway outcome | Explicit CLI completion and watchdog | Complete CLI, ESLint + TS |
| 31 | This document | docs(architecture): document AI and semantic intelligence infrastructure | Architecture, setup, results and remaining risks | Full suite, links and evaluation rerun |
