# Intent evaluation · 16 December 2026

The Phase 01 baseline passed 30 unit tests and 8 Chromium browser cases before implementation. On the final Phase 02 code, frozen installation, ESLint with zero warnings, strict TypeScript and the Next.js production build succeeded locally. Vitest passed 100 tests across six files. The original assertions remain intact.

| Playwright target | Cases passed |
| --- | --- |
| Chromium desktop, 1440 × 960 | 8 |
| Chromium touch emulation, 390 × 844 | 8 |
| WebKit desktop, intent journeys only | 4 |

The production journeys cover keyboard submission, explanation, conflict correction, answering and deferral, confirmation, revision comparison, restoration, manual entry, privacy notice and the original recommendation changes. Initial alert and budget selectors matched unrelated or nested content. The corrected tests target the main region and the summary row. Browser traces are disabled. Physical devices, Firefox, actual Safari, assistive technology and hosted CI were not exercised.

## Synthetic corpus

| Input | Expected behavior |
| --- | --- |
| 150 customized gift boxes, Ahmedabad, under ₹45,000 | Strict cap of 4,500,000 paise. Clarify dimensions, material and artwork for individual printing. |
| Mujhe 200 corporate T-shirts chahiye, Surat mein 15 din ke andar | 200 pieces, Surat, arrival 15 calendar days from the reference date |
| ₹300 per box for 150 boxes | ₹45,000 base with no assumption about delivery or taxes |
| Under ₹30,000 and a minimum of ₹40,000 on the same budget | Blocking contradiction |
| 5 packs of 20 | 5 packs, pack size 20 and 100 derived pieces |

The six visible fixtures have structured assertions in `compiler.test.ts`. A separate 19-case regression set in `holdout.test.ts` first exposed grouped flyer counts interpreted as prices, CAD and JPY handling, an irrelevant personalization question and an invented count unit. These cases are now fixed and serve as regression tests. They do not estimate general extraction accuracy.

## Performance

Run `pnpm exec vitest run performance --reporter=verbose --silent=false`. An isolated run on macOS x86_64, Node 22.18.0 and Vitest 4.1.12 used one warm-up pass over the six examples and 100 measured passes. The 600 samples gave a median of **0.309 ms** and a 95th percentile of **0.640 ms** per compilation. This covers the compiler and schema validation in Node only. It excludes browser rendering, startup, network and slower devices. There is no timing gate in CI.
