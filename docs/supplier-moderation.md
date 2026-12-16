# Local supplier moderation

Use a separate verified synthetic nonmember, as described in [review setup](verification-engine.md). Obtain the supplier reference under Supplier workspace → Settings. A trusted local operator assigns one profile with

```sh
pnpm exec tsx scripts/database.ts moderator reviewer@example.test SUPPLIER_UUID
```

In /review, select a profile or capability and record the reason. Review creates a decision record. Dispute requires a capability and suspends the supplier. Suspension withdraws the publication and blocks ordinary edits. Reinstatement returns to ACTIVE_PRIVATE, requiring a fresh approval for discovery. The queue shows up to 30 recent decisions. A moderation grant does not authorize evidence download or acceptance. Mutations recheck the grant and version and append audit and activity events.

This is a synthetic local workflow. There are no production administrators, public reviews or reliability ratings. Before real use, establish reviewer onboarding, conflicts-of-interest checks, grant revocation, independent verification standards, appeal handling, consent, retention and moderation policies.
