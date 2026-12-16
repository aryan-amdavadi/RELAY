# Progress

## Phase 01 · 16 December 2026

Implemented the local buyer workspace, resettable Ahmedabad order, blank manual brief, editable limits, deterministic evaluation, sorted comparison, evidence dialogs and copy-only follow-up. The example assumes a buyer-approved premium sample and print-ready artwork on day zero. Prices include setup, applicable printing, tax and delivery.

| Scenario | Verified outcome |
| --- | --- |
| Under ₹45,000 within 12 days | A qualifies at ₹38,500 with 3 days to spare. B is 2 days late. C needs printing confirmation. |
| Extend to 14 days | B leads at ₹32,000. A still qualifies. |
| Reset and lower the limit to ₹35,000 | No feasible quote. No recommendation. |
| Set the limit to ₹38,500 | A fails “Under” and passes “Up to”. |
| Change the scope or start a blank brief | Sample quotes are withdrawn. |

### Local evidence

Node 22.18.0 and pnpm 11.18.0 on macOS. The frozen install, development server, lint with zero warnings, strict type checking and production build succeeded. Vitest passed 30 tests. Playwright passed 8 tests against the production build in headless Chromium at 1440 × 960 and emulated 390 × 844. Coverage includes budget and deadline changes, scope invalidation, manual entry isolation, keyboard details, sorting and clipboard copy. Development layout checks at 320, 390, 768, 1024 and 1440 pixels found no horizontal overflow.

The GitHub Actions workflow is configured. Hosted CI, Firefox, Safari, physical devices and screen readers were not tested. ESLint 9 is deprecated but remains the supported major shared by the installed Next.js React, import and accessibility lint plugins. Review those peer ranges before upgrading.

### Boundaries and next milestone

All quotes are fictional and limited to the exact order. No supplier discovery, sending, persistence, date parsing, authentication, database or AI is present. A browser can deny clipboard access, in which case the text is selectable. The next proposed milestone is a reviewable intent compiler with explicit uncertainty and source evidence. See [roadmap](roadmap.md).

## Phase 02 · 16 December 2026

Implemented deterministic intent compilation, six categories, editable evidence-backed fields, conditional questions, local privacy warnings, readiness, explicit confirmation, in-memory revision comparison and restoration. Prepared an isolated provider interface. No external AI provider, persistence or supplier outreach is enabled.

Verified the Phase 01 baseline before implementation. Final local checks passed with pnpm 11.18.0 and Node 22.18.0. Frozen install, lint, strict TypeScript, 100 Vitest cases, production build and 20 browser cases succeeded. The original buyer journeys still show B leading at 14 days and no recommendation at 12 days under ₹35,000. See [evaluation](intent-evaluation.md) for browser coverage and measured timings.

The parser supports bounded vocabulary and single-order briefs. Rich terms remain in the intent when basic comparison cannot represent them. Revisions are local to the active brief. Privacy flags can miss sensitive data. The next proposed milestone is private workspaces and evidence-backed supplier capabilities, subject to ownership and privacy design. See [roadmap](roadmap.md).

## Phase 03 baseline

Verified main at `5aac0be` with the expected nine commits. Frozen install, lint, typecheck, 100 Vitest cases, build and 20 Chromium and WebKit browser cases passed locally. The sole untracked build guide is preserved. Docker Compose is installed but the daemon was unavailable. PostgreSQL 14.23 tools are installed.
