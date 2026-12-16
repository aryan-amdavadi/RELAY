# RELAY — From Intent to Fulfillment

RELAY helps buyers compare supplier offers against a purchasing brief. Phase 01 runs locally with one fictional Ahmedabad gift-box order. No accounts, credentials, external data, messages or purchases are involved.

## Run locally

Use Node 22.18.0 and pnpm 11.18.0, the versions tested for this milestone. From the repository root, run

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open [localhost:3000](http://localhost:3000). The app serves its own font and illustration. No environment file is required.

## One-minute walkthrough

1. Read the original requirement. Supplier A is the only confirmed match at ₹38,500 with three days to spare. Open **View details** to see each constraint.
2. Change **Delivery within** from 12 to 14. Supplier B now arrives on time and leads at ₹32,000.
3. Select **Reset example** and change **Total budget** to 35000. All three quotes remain visible, with no recommendation.
4. Reset and open **Draft follow-up** on Supplier C. Copy the question about distinct prints. No message is sent.
5. Change the quantity to withdraw the outdated comparison. **New brief** starts an empty manual draft. **Load example** restores the demo. Reloading discards edits.

## Verify

```sh
pnpm exec playwright install --only-shell chromium
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm test:e2e
```

On Linux CI use `pnpm exec playwright install --with-deps chromium` for system dependencies. Browser tests start the production build on loopback port 3191. Rebuild after application changes. Use `pnpm start` to serve the built app separately.

## Project notes

Read [architecture](docs/architecture.md), [progress](docs/progress.md) and [roadmap](docs/roadmap.md). [AGENTS.md](AGENTS.md) contains development rules.
