<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## RELAY project rules

- Read `docs/architecture.md` and `docs/progress.md` before modifying code. Inspect Git state first, preserve existing instructions, user work and working functionality, and implement only the assigned phase.
- Keep strict TypeScript and pnpm with a single lockfile. Keep domain logic independent of React, network, storage and AI. Separate any future AI interpretation from deterministic constraint evaluation.
- Keep amounts in integer paise. Rank only confirmed matches. A mandatory failure overrides unknowns, and unknowns block feasibility. Never present a winner without a feasible offer.
- Never fabricate supplier facts. Use labelled synthetic data in demos and tests. Avoid reading secrets and never expose credentials or private data in code, logs, fixtures or screenshots.
- Require explicit approval before any external outreach, sending, publishing, purchasing, pushing or deploying.
- Run relevant tests before declaring completion. For buyer changes run lint, type checking, unit tests, the production build and browser tests. Report actual results and any gaps.
- Update documentation after every milestone, including progress, assumptions, evidence, limitations and next steps. Reflect architectural changes in the architecture record.

## Intent review safeguards

- Read `docs/intent-engine.md`, `docs/intent-schema.md` and `docs/ai-provider-architecture.md` before changing interpretation.
- Preserve original UTF-16 evidence offsets, explicit uncertainty and buyer correction precedence. Inject a reference instant for relative dates. Keep INR in integer paise.
- Treat provider responses as untrusted suggestions. Never let model output confirm a draft, change a quotation, bypass a blocker or initiate an external action.
- Preserve revision lineage and the separate Phase 01 demo boundary. Keep real input out of test fixtures, analytics, logs and browser traces. Persist only authorized workspace data.
- Add synthetic regression cases for new patterns. Run the original buyer journeys alongside intent tests and record coverage and limitations.

## Permanent Git checkpoint protocol

Follow [the checkpoint protocol](docs/git-workflow.md) in every phase unless the project owner explicitly changes it. Make one meaningful, validated local Conventional Commit per completed checkpoint, in sequence. Continue autonomously after reporting its name, hash, validation and remaining work. Keep a final checkpoint summary.

Inspect status and changes, validate, fix defects, stage only explicit intended paths, inspect the staged diff for unrelated or sensitive content and run `git diff --cached --check`. After committing verify `git log -1 --oneline` and `git status --short`. Never stage RELAY-Codex-Prompts.md, secrets, private documents or generated data. Never bypass hooks, invent identity, disable tests, rewrite history, push or publish automatically.

Guest text must stay in memory. Authenticated storage is allowed only inside the authorized tenant. Never automatically import guest input, log private data or use real accounts in tests.

## Supplier safeguards

- Read [supplier architecture](docs/architecture.md), [authorization](docs/authorization.md), [evidence rules](docs/evidence-vault.md) and [publication controls](docs/capability-passport.md) before modifying supplier features.
- Preserve private defaults and scoped review grants. Require fresh server authorization and version checks for every supplier change. Serve buyer discovery exclusively from approved snapshots.
- Keep fictional suppliers isolated. Never use real evidence for tests. Keep evidence bytes, temporary files and secrets outside commits and public assets.
- Distinguish support, evidence, freshness, lifecycle and declared availability. Missing limits and availability are unknown. Never infer reliability, availability or verification from unrelated claims.
- Verify both legacy upgrades and empty installation. Run supplier and buyer journeys together. Benchmark only on synthetic test data.
Use the [fail-closed validation gate](docs/git-workflow.md) before checkpoint staging. Run mandatory checks as separate argv jobs. Stop on any failure and inspect suite counts before reporting results.
## Intelligence safeguards

- Read docs/intelligence-gateway.md and docs/ai-provider-setup.md first. Keep all external processing off by default and disabled in CI, tests and guest workflows. Never use live credentials, send data or spend money without explicit owner approval.
- Preserve narrow tasks, explicit preview, current resource and membership checks, versioned consent and atomic reservations before every attempt. Never log source, suggestions, credentials or provider errors. Check authority before cache access.
- Keep untrusted proposals advisory. Test against original UTF-16 evidence, corrections and strict constraints. Preserve the separate synthetic holdout. Run pnpm intelligence:eval and pnpm test:security alongside existing suites. A mocked adapter proves no live model quality.
## Scout safeguards

- Read docs/scout.md and docs/authorization.md before changing inquiries. Revalidate current membership, resource, matching, participation and recipient scope on the server. Only delivered projections enter a supplier inbox.
- Preserve the exact approval, transaction, ledger and revision boundaries. Keep message text inert. Require separate explicit approval for each follow-up. Never treat a supplier response as independent verification or a public passport edit.
- Use synthetic local accounts only. Keep external AI and communication disabled. Run pnpm scout:eval, the security subset and the production restart journeys alongside the existing regression gate.
