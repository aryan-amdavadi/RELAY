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
