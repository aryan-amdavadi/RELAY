# Phase 05 architecture and operating boundaries

## Entry points and routing

The app stays a modular monolith. The authenticated page renders a local analysis. The separate POST /api/intelligence route processes an approved reading of a saved resource. Guests remain on the in-memory compiler. POST /api/workspace handles policy, semantic lookup and reviewed changes through the usual services. Responses are private and non-cacheable.

The request contains workspace, actor, resource, current version, mode, task, approval and the displayed preview. The server checks the origin, session, membership, resource permissions and version, loads the description itself and rejects a mismatched preview. Only the selected source goes into the provider input. Supplier analysis requires a manager with an active private or published profile. Neither history nor evidence bytes, stored contacts, corrections or workspace context are appended. Contact details written inside the description are a residual risk.

| Mode | Behavior |
|---|---|
| DETERMINISTIC | Existing parsers and stored facts. No provider required. |
| AI_ASSISTED | Authorized provider proposes field readings. Local locks always protect existing values. |
| HYBRID | Same protections, with side-by-side comparison for every proposed field. |

All routes retain the original review. The routing policy considers ambiguity, completeness, mixed scripts, task, size, security flags, provider, personal permission and workspace allowlist. Managers can restrict processing to complex or incomplete inputs. Paid work still requires an atomic reservation. The UI shows application-generated reasons. A failed or refused request leaves local review available. No raw model reasoning is retained.

## Contracts, prompts and security

Domain contracts are in src/domain/intelligence. Server adapters, orchestration, registry of instructions, cache and ledger are in src/server/intelligence. The gateway accepts version 1 and one bounded plain source. Task allowlists separate buyer fields, capability fields and proposed concept labels. The two compilation tasks allow 24 claims and 12 seconds. Ambiguity, clarification, concept and two refinement tasks allow eight claims and seven seconds. Instructions request at most eight. Inputs max out at 4,000 UTF-16 units. Embeddings use a separate local vector contract with up to 512 units.

The adapters accept an injected transport or deterministic extractor. Provider JSON is untrusted. The OpenAI adapter reads at most 64,000 bytes. Strict task schemas validate types, offsets, text bounds and unexpected properties. Incomplete messages, invalid JSON, unsafe markup and suspicious content fail closed. Instructions are separate from the JSON data. A heuristic preflight blocks common injection and sensitive patterns, including phone, email, identity, address, banking and credential markers. Filtering cannot reliably anonymize arbitrary multilingual text. The primary control is absence of authority. There are no tools, generated links to visit, provider-controlled queries or mutation operations. React renders text. Server responses exclude raw provider messages and exceptions.

## Evidence, guardian and reconciliation

Claims keep field, proposed and normalized values, revision and source identifiers. Grounding checks original UTF-16 slices and surrogate boundaries. A matching quote establishes location only. A differing interpretation stays a suggestion. Incorrect spans yield UNSUPPORTED. Existing conflicting values yield CONFLICT, distinct competing proposals yield AMBIGUOUS, identical protected strings yield AGREEMENT, new literal values yield COMPLEMENTARY and other readings need review. Equivalence is deliberately strict. E.g. formatting changes can require human review. Extraction certainty, evidence scope, commercial approval, freshness and availability stay independent.

The guardian has no write capability. Confirmed snapshots, user corrections, mandatory terms, exclusions and supplier limits remain intact. Corrections go through existing versioned services and require renewed confirmation. Per-unit base amounts are derived deterministically in integer paise. Unspecified tax and shipping remain unresolved. Multiple deliverables can require separate briefs. No new quote or delivery promise is inferred.

## Copilots and scenarios

The procurement copilot prioritizes up to three questions, reuses structured choices and permits free text, unknown, not applicable or later decisions. Deferred reasons enter revision history and cannot waive a mandatory field. Candidate changes use the same parser and original date anchor. Preview runs locally. Only explicit adoption submits a correction and appends an unconfirmed revision. No market impact is estimated. The supplier copilot separates outsourcing, conditions, limits and approximate capacity. Local field suggestions save individually through the claim service. External suggestions stay separate from save and publish controls.

## Registry and projections

The reviewed v1 registry extends the existing process taxonomy and materials. It maps canonical names and language aliases, and distinguishes broader, narrower, related, potential substitute and incompatible relations. Only selected relationships are populated. Adding a mapping requires source review. Related labels are never proof of interchangeable processes.

Intent DNA stores the schema and registry versions, constraints including value, units, operator, priority, method, normalized amounts, count, dates, evidence offsets, recognized concepts, missing and deferred fields, ambiguities, conflict fields and confirmation state. These enter SHA-256 after recursive key ordering. Array order matters. Identity, revision and timestamp are outside the digest. Raw fingerprints are private derived data. They provide no anonymization. Each revision owns its projection. Historic rows may lack one. Current views can derive it from the snapshot. No stale projection is used to authorize review.

Private Capability DNA contains the saved claim summary, concept matches, dependencies, regions, expiry and visibility. Evidence remains keyed separately to the exact claim revision. Passport DNA derives solely from the public view and references claims by publication revision and ordinal. It carries only disclosed regions and evidence scope. Its snapshot state is historical. Retrieval rechecks current publication and freshness rather than trusting stale metadata.

## Discovery and vectors

The SQL query joins the active publication pointer, managed publisher, opt-in, lifecycle and privacy filters before returning results. Only selected claim fields participate. Unsupported claims are excluded. A GIN prefilter and field-level full-text, canonical or alias and adjacent matches produce up to 25 claims ordered by direct match, lexical match, related match and stable identifiers. The response gives the matched fields, process, revision, conditions, gaps and freshness. No commercial ranking or feasibility is calculated. Withdrawn or suspended publications cannot be rediscovered. There is no discovery cache.

The optional embedding path accepts one bounded set of registry identifiers from a local or fixture provider. It validates finite dimensions and nonzero norm, normalizes, and keeps model, provider, version, generation time, source fingerprint, revision, scope and invalidation metadata in memory. Cosine comparisons reject incompatible spaces. PostgreSQL did not list vector in pg_available_extensions. No vector index or live embedding provider was configured. Persistent vector retrieval would need extension support, controlled rebuilds, deletion and a fresh publication check.

## Cost, cache and reliability

Every transmitted attempt requires a committed reservation. The workspace lock and a transaction-scoped global advisory lock serialize limit checks. UTC day and month totals use estimates where available and reserved maximums otherwise. Fixed integer micro-USD rates multiply maximum input and output tokens. Server and workspace caps, a per-user ceiling and a 100-attempt daily user limit apply. The dashboard reports estimates separately from unresolved holds. No invoice or exchange rate is assumed.

The service reacquires workspace locks and rechecks access, consent, preview and policy before dispatch. Locks are held through the bounded provider call. This trades throughput for predictable revocation. An aborted transaction can leave a conservative hold requiring operational reconciliation. Only a 429 without Retry-After permits one jittered retry with a fresh reservation. Other failures defer to a deliberate retry. Cancellation cannot guarantee a provider has stopped billing.

Successful proposals may be reused for 60 seconds in a 64-entry process cache after authorization. Keys hash actor, session, tenant, mode, purpose, input, revision, policy and consent versions, model, pricing, schema, registry and prompt version. Concurrent duplicate keys and work above 32 active keys fall back locally. No distributed deduplication or rate limiter is claimed. See [setup](ai-provider-setup.md), [evaluation](intelligence-evaluation.md) and [performance](intelligence-performance.md).
