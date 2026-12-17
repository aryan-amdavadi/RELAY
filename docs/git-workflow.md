# Permanent checkpoint protocol

1. Split work into logically independent, recoverable checkpoints. Inspect branch, status and relevant changes. Preserve existing work, particularly the untracked RELAY-Codex-Prompts.md. Never edit, delete or stage that document without explicit authorization.
2. Run relevant validation at every checkpoint. Fix defects before declaring success. Resolve missing infrastructure locally where possible and report any remaining limitation. Never disable tests or validation.
3. Stage only intended paths explicitly. Avoid blanket adds. Inspect the staged diff and run `git diff --cached --check`. Exclude secrets, populated environment files, credentials, keys, customer data, dumps, data volumes, sensitive traces, generated builds, dependencies, personal documents and unrelated work. Placeholder-only environment templates are permitted.
4. Create a local Conventional Commit after each successful checkpoint. Never make empty commits, bypass hooks, invent Git identity or alter unrelated global configuration. Preserve work and report missing identity. No history rewriting, hard resets, forced cleanup, rebase, amend, pushing or publishing without separate explicit authorization.
5. Verify `git log -1 --oneline` and `git status --short`. Report checkpoint name, hash, validation and remaining work. Continue autonomously. Summarize each commit, completed functionality and checks at handoff. These rules apply permanently unless the owner explicitly changes them.
## Required validation gate

Run `node scripts/checkpoint.mjs pnpm lint :: pnpm typecheck :: pnpm test` with the checks appropriate to the change. Each command runs directly with its arguments. Keep credentials and private data out of arguments. The transcript records each start, success or failure. An empty job, missing executable, signal or nonzero status terminates the gate. Verify the command exit status and inspect actual test counts. A skipped suite or unavailable service remains unverified. Run `node --test scripts/checkpoint.test.mjs` to exercise failure handling.

Only after successful validation, stage explicit reviewed paths, inspect the staged diff and run the whitespace check. When automating these distinct operations use a strict shell with the gate as its own command. Avoid conditional chains and pipelines that can mask failures. The validator itself has no staging or commit step.
## Scout evidence

Keep benchmark data, exports, temporary database files, credentials and browser traces out of staging. Use explicit paths. Keep the original Phase 6/ folder untouched. Verify the final range against the recorded baseline and include the final commit in the handoff after committing. See [Phase 07](phase-07.md).
