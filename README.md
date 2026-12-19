# RELAY — From Intent to Fulfillment

RELAY helps buyers compare supplier offers against a purchasing brief. Phase 02 turns supported procurement language into an editable local brief. The original fictional Ahmedabad comparison remains available. Phase 03 adds persistent, authenticated personal and team workspaces. Phase 04 adds a supplier portal, private evidence and an authenticated catalog. Phase 06 compares confirmed requirements with approved publications. Guests can still explore the original comparison without signing in.

## Run locally

Use Node 22.18.0 and pnpm 11.18.0, the versions tested for this milestone. From the repository root, run

```sh
pnpm install --frozen-lockfile
pnpm db:up
pnpm db:migrate
pnpm db:check
RELAY_AI_ENABLED=false pnpm dev --hostname 127.0.0.1
```

Open [the guest demo](http://127.0.0.1:3000) or [register](http://127.0.0.1:3000/sign-up). The app serves its own font and illustration. No environment file is required.

Use Docker Compose or native PostgreSQL. See [setup](docs/local-development.md), [database](docs/database.md), [authentication](docs/authentication.md), [workspaces](docs/workspaces.md), [permissions](docs/authorization.md), [persistence](docs/requirement-persistence.md), [history](docs/revision-history.md), [privacy](docs/privacy-and-security.md), [validation](docs/testing.md) and [Git checkpoints](docs/git-workflow.md).

In the dashboard, choose visibility before typing. Drafts autosave. Analyze and answer questions, then explicitly confirm. Use Team to create a shared workspace. Invitations are local and require a verified synthetic recipient. Use Import draft from the guest page to explicitly copy just the description into your active private workspace.

## Review a saved brief or capability

Open the procurement copilot on an analyzed requirement to inspect Intent DNA, answer questions or preview one change. The supplier copilot lives under Capabilities. On Discover suppliers, choose **Search by concept**. Results indicate related descriptions only.

[Settings → Intelligence](http://127.0.0.1:3000/intelligence) shows workspace policy, consent and usage. External AI is off by default. The authenticated [synthetic lab](http://127.0.0.1:3000/intelligence-lab) works without a key. See [Phase 05 results](docs/phase-05.md), [architecture](docs/intelligence-gateway.md) and [optional provider setup](docs/ai-provider-setup.md).

## Explore the supplier workspace

Create a synthetic account, go to Team, create an organization and choose [Supplier workspace](http://127.0.0.1:3000/supplier). Complete the nine steps. Use **Capabilities** to create a declaration manually or review a text extraction. Inspect the graph, record dated production rates and add private evidence. Under **Capability Passport**, review the saved buyer view before explicitly publishing to the local catalog.

Open [Discover suppliers](http://127.0.0.1:3000/suppliers) to search approved revisions or visit the [fictional lab](http://127.0.0.1:3000/supplier-demo) for isolated examples. No external publication, real verification, messaging or reservations are provided.

Read the [supplier guide](docs/supplier-portal.md), [onboarding instructions](docs/supplier-onboarding.md), [passport controls](docs/capability-passport.md), [verification setup](docs/verification-engine.md) and [performance results](docs/supplier-performance.md).

## Analyze a guest requirement

Select **Try an example** or **Clear**, enter a requirement and choose **Analyze requirement** (Ctrl or Cmd + Enter). Try “150 boxes in Ahmedabad within 12 days, under ₹30,000, minimum budget ₹40,000.” Resolve the budget with “Under ₹48,000”. Select a field to inspect its source. Review the complete brief before confirming. Edit and compare changes under **History**. Restoring appends an unconfirmed revision.

**New brief** also offers manual box-order entry. Fill all structured fields and choose **Review manual brief**. Text analysis uses the description alone. Changing the source and analyzing it, starting a manual review, clearing or reloading discards the previous history. New briefs never inherit example quotations.

Read the [intent engine guide](docs/intent-engine.md), [schema](docs/intent-schema.md), [clarification rules](docs/clarification-engine.md), [provider boundary](docs/ai-provider-architecture.md) and [evaluation results](docs/intent-evaluation.md).

## Original comparison walkthrough

1. Read the original requirement. Supplier A is the only confirmed match at ₹38,500 with three days to spare. Open **View details** to see each constraint.
2. Change **Delivery within** from 12 to 14. Supplier B now arrives on time and leads at ₹32,000.
3. Select **Reset example** and change **Total budget** to 35000. All three quotes remain visible, with no recommendation.
4. Reset and open **Draft follow-up** on Supplier C. Copy the question about distinct prints. No message is sent.
5. Change the quantity to withdraw the outdated comparison. **New brief** starts an empty manual draft. **Load example** restores the demo. Reloading discards edits.

## Verify

```sh
RELAY_TARGET=test pnpm db:migrate
pnpm exec playwright install --only-shell chromium
pnpm lint
pnpm typecheck
pnpm test
pnpm test:integration
pnpm intelligence:eval
pnpm test:security
pnpm build
pnpm test:e2e
```

On Linux CI use `pnpm exec playwright install --with-deps chromium` for system dependencies. Browser tests start the production build on loopback port 3191. Rebuild after application changes. Use `pnpm start` to serve the built app separately.

To include the additional WebKit intent, workspace and supplier cases, run the following after the build.

```sh
pnpm exec playwright install webkit
RELAY_WEBKIT=1 pnpm test:e2e
```

## Project notes

Read [architecture](docs/architecture.md), [progress](docs/progress.md) and [roadmap](docs/roadmap.md). [AGENTS.md](AGENTS.md) contains development rules.

## Find suppliers for a confirmed requirement

Open a confirmed requirement in a workspace where you have edit access. Choose **Find suppliers** to review the current public catalog, inspect conflicts and unanswered questions, compare up to three options and save references for this revision. A catalog with no published suppliers will be empty. No messages are sent. See the [Phase 06 guide, synthetic demo and validation](docs/matching.md). Run `pnpm matching:eval` against the migrated local test database for the offline fixture exercise.
## Request supplier answers with Scout

On a confirmed match, choose **Plan with Scout** and inspect the supplier-specific questions and recipient preview. Approve the saved revision, then explicitly send it internally. Only participating supplier organizations can receive it. [Inquiries](http://127.0.0.1:3000/inquiries) contains campaign history, supplier responses, notifications and communication preferences. Use synthetic accounts locally.

Read the [walkthrough](docs/scout.md) and [Phase 07 report](docs/phase-07.md). Run `pnpm scout:eval` for the isolated gift-box exercise and `pnpm scout:bench` for rollback-only measurements. External AI and communication stay disabled. There is no binding quote, order or automatic outreach.

## Private nonbinding offers

Open a confirmed requirement and choose **Compare delivered quotations**, or choose **Review delivered cost** on a submitted Scout quotation. Review individual contributions, conditions and unresolved inputs before drafting a clarification or rechecking matching. See the [Phase 08 guide](docs/offer-intelligence.md).

## Coalition planning

From a confirmed requirement choose **Plan with multiple suppliers**. Review the task graph, compare supported and incomplete alternatives, and save a private revision before preparing unsent inquiries. Explore fictional examples at `/coalition-lab`. See [Phase 09 setup, assumptions, validation and limits](docs/coalition.md).

## Phase 10 · Fulfillment simulation

On a confirmed brief, open a reviewed saved plan and choose **Simulate fulfillment**. Compare disruptions, replay a saved private revision or open `/simulation-lab` for a fictional missed pickup. Results are advisory and never reserve capacity. Apply the local migration before private use. See [simulation setup, controls, evidence and limitations](docs/simulation.md). Run `pnpm simulation:eval` and `pnpm simulation:bench` with the test database available.

## Phase 11 · Alternative Finder

Choose **Find alternatives** on a reviewed coalition plan or from fulfillment simulation. Examine evidence, compare changes and keep private revisions. Scout questions stay unsent. See the [operating guide](docs/alternatives.md) for migration 0013, search limits, replay, evaluation and benchmarks.

## Phase 12 · Negotiation Intelligence

Open **Explore negotiation** from a submitted quotation to review total cost, test permitted changes, compare fallbacks and save an unsent draft. The [buyer and operator guide](docs/negotiation.md) covers private records, migration 0014, evaluation and benchmarks. This workflow cannot send or accept an offer.
