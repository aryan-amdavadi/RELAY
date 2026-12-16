# Scoped local evidence review

Register a separate synthetic account ending in @example.test outside the supplier organization. An operator with local database access can verify its test address and grant one evidence assignment. Replace the placeholder with the reference shown in Evidence vault.

```sh
pnpm db:verify reviewer@example.test
pnpm exec tsx scripts/database.ts assign reviewer@example.test EVIDENCE_UUID
```

Sign in as that reviewer and open /review. Examine the attachment and confirm your examination. Record a reason and decision. Assignments check the verified synthetic identity, exact evidence, supplier and absence of current membership and supplier revision authorship. Ordinary roles confer no review grants. The operator must independently establish reviewer eligibility in a real system.

A pending upload is self-declared. Acceptance of a current, unexpired, revision-matched claim can record document support, simulated independent verification or historical fulfillment. The server checks the attachment hash on acceptance. Rejection, dispute and revocation remove positive status. Revocation is terminal. Decisions record actor, timestamp, claim scope, reason, attachment and expiry separately from the original record. Negative review withdraws an active publication. A later positive decision requires explicit publication to become visible.

All decisions are local simulations. A printer photograph cannot establish throughput, availability or delivery reliability. Nothing confers broad supplier verification.
