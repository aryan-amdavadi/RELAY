# Requirement persistence

A new authenticated description creates a DRAFT with a mutable draft row and an idempotency key. Drafts default to private. Select shared visibility in a team before first save. Personal and imported drafts are always private. Guest analysis never posts text automatically. Import draft first displays the destination. Approval copies only the source text, without quotes, confirmation or corrections.

The composer debounces nonempty text for 900 ms, allows explicit save, serializes writes, displays status and retries, and warns on pending navigation. Sign-out and workspace switching in the current tab wait for pending edits. Recover saved work through Drafts or My requirements. A failed save retains text in page state. Reauthenticate in another tab before retrying. Unsaved text can be lost if the tab is forcibly closed. No offline browser storage is used.

Analyze creates a server-compiled revision in NEEDS_CLARIFICATION or READY_FOR_REVIEW. Explicit confirmation checks readiness and records CONFIRMED. A new source draft or edit invalidates the current confirmation. Changing source text recompiles without prior manual overrides. Archive stores the prior state and unarchive restores it. Duplicate creates a private text-only draft. Only the author can delete a never-analyzed draft after password verification.

Search uses a bound substring against visible source and title. Database filters include status and category. Sorting by modification, creation, comparable total cap or arrival uses ID as a tie-breaker. Pages contain ten records. Non-comparable prices sort last. Authenticated requirements never receive demo quotes.
