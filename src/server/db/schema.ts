import {
  pgTable as table,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  bigint,
  pgEnum,
  unique,
  uniqueIndex,
  index,
  primaryKey,
  foreignKey,
  check,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import type { Intent } from "../../domain/intent/schemas";
const id = () =>
  text()
    .primaryKey()
    .default(sql`gen_random_uuid()::text`);
const str = () => text().notNull();
const time = () => timestamp({ withTimezone: true });
const stamp = () => time().notNull().defaultNow();
const times = () => ({ createdAt: stamp(), updatedAt: stamp() });

export const user = table("user", {
  id: id(),
  name: str(),
  email: str().unique(),
  emailVerified: boolean().notNull().default(false),
  image: text(),
  ...times(),
});
const uid = () => str().references(() => user.id, { onDelete: "cascade" });
const actor = () => text().references(() => user.id, { onDelete: "set null" });
export const session = table(
  "session",
  {
    id: id(),
    token: str().unique(),
    userId: uid(),
    expiresAt: time().notNull(),
    ipAddress: text(),
    userAgent: text(),
    ...times(),
  },
  (t) => [index().on(t.userId)],
);
export const account = table(
  "account",
  {
    id: id(),
    userId: uid(),
    providerId: str(),
    accountId: str(),
    password: text(),
    accessToken: text(),
    refreshToken: text(),
    idToken: text(),
    accessTokenExpiresAt: time(),
    refreshTokenExpiresAt: time(),
    scope: text(),
    ...times(),
  },
  (t) => [unique().on(t.providerId, t.accountId), index().on(t.userId)],
);
export const verification = table(
  "verification",
  { id: id(), identifier: str(), value: str(), expiresAt: time().notNull(), ...times() },
  (t) => [index().on(t.identifier)],
);

export const role = pgEnum("role", ["OWNER", "ADMIN", "MEMBER", "VIEWER"]);
export const org = table("organization", {
  id: id(),
  name: str(),
  personal: text()
    .unique()
    .references(() => user.id, { onDelete: "cascade" }),
  ...times(),
});
const tenant = () => str().references(() => org.id, { onDelete: "cascade" });
export const members = table(
  "membership",
  { org: tenant(), uid: uid(), role: role().notNull(), joined: stamp() },
  (t) => [
    primaryKey({ columns: [t.org, t.uid] }),
    index().on(t.uid),
    uniqueIndex("one_owner")
      .on(t.org)
      .where(sql`${t.role}='OWNER'`),
  ],
);
export const prefs = table("preferences", {
  uid: uid().primaryKey(),
  active: text().references(() => org.id, { onDelete: "set null" }),
  home: text().references(() => org.id, { onDelete: "set null" }),
  language: str().default("English"),
  currency: str().default("INR"),
  zone: str().default("Asia/Kolkata"),
  privateDefault: boolean().notNull().default(true),
  ...times(),
});
export const invites = table(
  "invitation",
  {
    id: id(),
    org: tenant(),
    email: str(),
    role: role().notNull(),
    sender: actor(),
    expires: time().notNull(),
    revoked: time(),
    accepted: time(),
    created: stamp(),
  },
  (t) => [index().on(t.email), index().on(t.org), check("no_owner_invites", sql`${t.role}<>'OWNER'`)],
);
export const lifecycle = pgEnum("lifecycle", [
  "DRAFT",
  "NEEDS_CLARIFICATION",
  "READY_FOR_REVIEW",
  "CONFIRMED",
  "ARCHIVED",
]);
export const briefs = table(
  "requirement",
  {
    id: id(),
    org: tenant(),
    creator: actor(),
    private: boolean().notNull().default(true),
    status: lifecycle().notNull().default("DRAFT"),
    prior: lifecycle(),
    title: str(),
    category: str(),
    quantity: str(),
    budget: bigint({ mode: "number" }),
    deadline: text(),
    version: integer().notNull().default(1),
    revision: integer().notNull().default(0),
    request: str(),
    ...times(),
  },
  (t) => [
    unique().on(t.org, t.id),
    unique().on(t.org, t.creator, t.request),
    index().on(t.org, t.updatedAt, t.id),
    index().on(t.org, t.status),
    check("safe_paise", sql`${t.budget} between 1 and 9007199254740991`),
  ],
);
const parent = () => ({ org: tenant(), brief: str() });
function links(t: {
  org: import("drizzle-orm/pg-core").AnyPgColumn;
  brief: import("drizzle-orm/pg-core").AnyPgColumn;
}) {
  return foreignKey({ columns: [t.org, t.brief], foreignColumns: [briefs.org, briefs.id] }).onDelete(
    "cascade",
  );
}
export const drafts = table("draft", { ...parent(), body: str(), updated: stamp() }, (t) => [
  primaryKey({ columns: [t.org, t.brief] }),
  links(t),
]);
export const revisions = table(
  "revision",
  {
    id: id(),
    ...parent(),
    number: integer().notNull(),
    actor: actor(),
    created: stamp(),
    schema: integer().notNull().default(1),
    snapshot: jsonb().$type<Intent>().notNull(),
    origin: str(),
    changed: str().array().notNull(),
    restored: integer(),
    dna: jsonb(),
  },
  (t) => [unique().on(t.org, t.brief, t.number), links(t)],
);
export const confirmations = table(
  "confirmation",
  { id: id(), ...parent(), number: integer().notNull(), actor: actor(), created: stamp() },
  (t) => [
    foreignKey({
      columns: [t.org, t.brief, t.number],
      foreignColumns: [revisions.org, revisions.brief, revisions.number],
    }).onDelete("cascade"),
    unique().on(t.org, t.brief, t.number),
  ],
);
const event = () => ({
  id: id(),
  org: tenant(),
  actor: actor(),
  kind: str(),
  resource: text(),
  created: stamp(),
});
export const activity = table("activity", event(), (t) => [index().on(t.org, t.created)]);
export const audit = table("audit", event(), (t) => [index().on(t.org, t.created)]);
export const evidenceState = pgEnum("evidence_state", [
  "SELF_DECLARED",
  "DOCUMENT_SUPPORTED",
  "INDEPENDENTLY_VERIFIED",
  "HISTORICAL_FULFILLMENT",
  "EXPIRED",
  "DISPUTED",
  "UNKNOWN",
]);
export const profiles = table(
  "supplier",
  {
    id: id(),
    org: tenant(),
    name: str(),
    category: str(),
    areas: str().array().notNull(),
    private: boolean().notNull().default(true),
    managed: boolean().notNull().default(false),
    lifecycle: str().default("DRAFT"),
    version: integer().notNull().default(0),
    details: jsonb(),
    published: integer(),
    optIn: boolean().notNull().default(false),
    state: evidenceState().notNull().default("UNKNOWN"),
    ...times(),
  },
  (t) => [
    unique().on(t.org, t.id),
    uniqueIndex("one_portal")
      .on(t.org)
      .where(sql`${t.managed}`),
    check(
      "supplier_life",
      sql`${t.lifecycle} in ('DRAFT','ACTIVE_PRIVATE','PUBLISHED','SUSPENDED','ARCHIVED')`,
    ),
  ],
);
export const capabilities = table(
  "capability",
  {
    id: id(),
    org: tenant(),
    profile: str(),
    version: integer().notNull().default(0),
    spec: jsonb(),
    process: str(),
    materials: str().array().notNull(),
    min: integer(),
    max: integer(),
    unit: str(),
    customization: str().array().notNull(),
    region: str(),
    lead: str(),
    capacity: str(),
    state: evidenceState().notNull().default("UNKNOWN"),
    observed: stamp(),
    expires: time(),
  },
  (t) => [
    unique().on(t.org, t.id),
    foreignKey({ columns: [t.org, t.profile], foreignColumns: [profiles.org, profiles.id] }).onDelete(
      "cascade",
    ),
    check("quantity_limits", sql`${t.min}>0 and ${t.max}>0 and ${t.min}<=${t.max}`),
  ],
);
export const evidence = table(
  "evidence",
  {
    id: id(),
    org: tenant(),
    capability: str(),
    fileKey: text().unique(),
    digest: text(),
    scope: text(),
    revision: integer(),
    review: str().default("PENDING"),
    kind: evidenceState().notNull(),
    source: str(),
    observed: stamp(),
    method: str(),
    expires: time(),
    metadata: jsonb().notNull(),
  },
  (t) => [
    foreignKey({
      columns: [t.org, t.capability],
      foreignColumns: [capabilities.org, capabilities.id],
    }).onDelete("cascade"),
    unique().on(t.org, t.id),
    index().on(t.org, t.capability),
  ],
);
const owned = () => ({ id: id(), org: tenant(), profile: str(), created: stamp() });
const history = () => ({
  ...owned(),
  actor: actor(),
  version: integer().notNull(),
  snapshot: jsonb().notNull(),
  schema: integer().notNull().default(1),
});
import type { AnyPgColumn } from "drizzle-orm/pg-core";
type Owned = { org: AnyPgColumn; profile: AnyPgColumn };
const ownerLink = (t: Owned) =>
  foreignKey({ columns: [t.org, t.profile], foreignColumns: [profiles.org, profiles.id] }).onDelete(
    "cascade",
  );
const capLink = (t: { org: AnyPgColumn; capability: AnyPgColumn }) =>
  foreignKey({
    columns: [t.org, t.capability],
    foreignColumns: [capabilities.org, capabilities.id],
  }).onDelete("cascade");
export const profileHistory = table("supplier_revision", history(), (t) => [
  ownerLink(t),
  unique().on(t.org, t.profile, t.version),
]);
export const claimHistory = table(
  "capability_revision",
  { ...history(), dna: jsonb(), capability: str() },
  (t) => [ownerLink(t), capLink(t), unique().on(t.org, t.capability, t.version)],
);
export const facilities = table(
  "facility",
  { ...owned(), name: str(), details: jsonb().notNull() },
  (t) => [ownerLink(t), unique().on(t.org, t.id)],
);
export const machines = table(
  "production_resource",
  { ...owned(), facility: str(), capability: str(), name: str(), details: jsonb().notNull() },
  (t) => [
    ownerLink(t),
    capLink(t),
    unique().on(t.org, t.id),
    foreignKey({
      columns: [t.org, t.facility],
      foreignColumns: [facilities.org, facilities.id],
    }).onDelete("cascade"),
  ],
);
export const relations = table(
  "process_edge",
  {
    ...owned(),
    capability: str(),
    target: str(),
    relation: str(),
    version: integer().notNull(),
    details: jsonb().notNull(),
  },
  (t) => [
    ownerLink(t),
    capLink(t),
    foreignKey({
      columns: [t.org, t.target],
      foreignColumns: [capabilities.org, capabilities.id],
    }).onDelete("cascade"),
    unique().on(t.org, t.capability, t.target, t.relation),
    check("distinct_process", sql`${t.capability} <> ${t.target}`),
  ],
);
export const plans = table(
  "capacity_entry",
  {
    ...owned(),
    capability: str(),
    resource: text(),
    version: integer().notNull(),
    details: jsonb().notNull(),
  },
  (t) => [
    ownerLink(t),
    capLink(t),
    index().on(t.org, t.capability, t.version),
    foreignKey({ columns: [t.org, t.resource], foreignColumns: [machines.org, machines.id] }).onDelete(
      "cascade",
    ),
  ],
);
export const windows = table(
  "availability_window",
  { ...owned(), capability: str(), version: integer().notNull(), details: jsonb().notNull() },
  (t) => [ownerLink(t), capLink(t), index().on(t.org, t.capability, t.version)],
);
export const reviewers = table("review_grant", { ...owned(), uid: uid(), scope: str() }, (t) => [
  ownerLink(t),
  unique().on(t.uid, t.profile, t.scope),
]);
export const decisions = table(
  "supplier_review",
  {
    ...owned(),
    actor: actor(),
    proof: text(),
    capability: text(),
    decision: str(),
    reason: str(),
    scope: str(),
    expires: time(),
  },
  (t) => [
    ownerLink(t),
    index().on(t.org, t.profile, t.created),
    foreignKey({ columns: [t.org, t.proof], foreignColumns: [evidence.org, evidence.id] }).onDelete(
      "cascade",
    ),
    foreignKey({
      columns: [t.org, t.capability],
      foreignColumns: [capabilities.org, capabilities.id],
    }).onDelete("cascade"),
  ],
);
export const passports = table(
  "passport",
  { ...history(), dna: jsonb(), publicView: jsonb().notNull() },
  (t) => [
    index("passport_claim_terms").using(
      "gin",
      sql`jsonb_to_tsvector('simple'::regconfig, ${t.publicView}->'claims', '["string"]'::jsonb)`,
    ),
    index("passport_catalog_order").on(sql`lower(${t.publicView}->>'name')`, t.id),
    ownerLink(t),
    unique().on(t.org, t.profile, t.version),
  ],
);
export const aiPolicy = table("ai_policy", {
  org: tenant().primaryKey(),
  version: integer().notNull(),
  settings: jsonb().notNull(),
  updated: stamp(),
});
export const aiConsent = table(
  "ai_consent",
  {
    org: tenant(),
    uid: uid(),
    version: integer().notNull(),
    permitted: boolean().notNull(),
    updated: stamp(),
  },
  (t) => [
    primaryKey({ columns: [t.org, t.uid] }),
    foreignKey({ columns: [t.org, t.uid], foreignColumns: [members.org, members.uid] }).onDelete(
      "cascade",
    ),
  ],
);
const micro = () => bigint({ mode: "bigint" });
export const aiUsage = table(
  "ai_usage",
  {
    id: id(),
    org: text().references(() => org.id, { onDelete: "set null" }),
    actor: actor(),
    created: stamp(),
    task: str(),
    provider: str(),
    model: str(),
    pricing: str(),
    policy: integer().notNull(),
    reason: str(),
    status: str(),
    reserved: micro().notNull(),
    estimate: micro(),
    input: integer(),
    output: integer(),
    latency: integer(),
    request: text(),
  },
  (t) => [
    index().on(t.org, t.created),
    index().on(t.created),
    index().on(t.actor, t.created),
    check("nonnegative_usage", sql`${t.reserved}>=0 and (${t.estimate} is null or ${t.estimate}>=0)`),
  ],
);
const matchingTarget = () => ({
  ...parent(),
  number: integer().notNull(),
  actor: actor(),
  created: stamp(),
});
const confirmedLink = (t: { org: AnyPgColumn; brief: AnyPgColumn; number: AnyPgColumn }) =>
  foreignKey({
    columns: [t.org, t.brief, t.number],
    foreignColumns: [confirmations.org, confirmations.brief, confirmations.number],
  }).onDelete("cascade");
export const matchRuns = table(
  "match_run",
  {
    id: id(),
    ...matchingTarget(),
    signature: str(),
    cap: integer().notNull(),
    state: str(),
    report: jsonb().notNull(),
  },
  (t) => [
    confirmedLink(t),
    unique().on(t.org, t.brief, t.number, t.actor, t.signature),
    index().on(t.org, t.brief, t.created),
    check("match_cap", sql`${t.cap} in (50,150,500)`),
  ],
);
export const shortlist = table(
  "shortlist",
  { ...matchingTarget(), supplier: str(), publication: integer().notNull() },
  (t) => [
    confirmedLink(t),
    primaryKey({ columns: [t.org, t.brief, t.number, t.supplier] }),
    check("shortlist_publication", sql`${t.publication}>0`),
  ],
);
// One thread per recipient and confirmed revision. Campaigns group threads by name.
export const scoutSettings = table("scout_settings", {
  org: tenant().primaryKey(),
  version: integer().notNull(),
  settings: jsonb().notNull(),
  updated: stamp(),
});
export const inquiries = table(
  "inquiry",
  {
    id: id(),
    ...matchingTarget(),
    recipient: str(),
    profile: str(),
    publication: integer().notNull(),
    campaign: str(),
    scope: text().notNull().default("whole"),
    target: jsonb().notNull(),
    version: integer().notNull().default(1),
    revision: integer().notNull().default(1),
    sent: integer().notNull().default(0),
    state: str().default("DRAFT"),
    updated: stamp(),
    draft: jsonb(),
    response: integer().notNull().default(0),
    active: boolean().notNull().default(false),
    deadline: time(),
    opened: time(),
    blocked: boolean().notNull().default(false),
  },
  (t) => [
    confirmedLink(t),
    foreignKey({
      columns: [t.recipient, t.profile, t.publication],
      foreignColumns: [passports.org, passports.profile, passports.version],
    }).onDelete("cascade"),
    unique().on(t.org, t.brief, t.number, t.recipient, t.scope),
    unique().on(t.id, t.recipient),
    index().on(t.org, t.updated, t.id),
    index().on(t.recipient, t.updated, t.id),
    index().on(t.org, t.brief, t.number, t.campaign),
    check(
      "different_participants",
      sql`${t.org}<>${t.recipient} and ${t.sent}<=${t.revision} and ${t.sent}>=0`,
    ),
  ],
);
const thread = () => str().references(() => inquiries.id, { onDelete: "cascade" });
const entry = () => ({
  inquiry: thread(),
  revision: integer().notNull(),
  created: stamp(),
  actor: actor(),
});
export const inquiryRevisions = table(
  "inquiry_revision",
  { ...entry(), dna: jsonb().notNull(), digest: str(), disclosure: str() },
  (t) => [primaryKey({ columns: [t.inquiry, t.revision] })],
);
type Bound = { inquiry: AnyPgColumn; revision: AnyPgColumn };
const revisionLink = (t: Bound) =>
  foreignKey({
    columns: [t.inquiry, t.revision],
    foreignColumns: [inquiryRevisions.inquiry, inquiryRevisions.revision],
  }).onDelete("cascade");
export const inquiryApprovals = table(
  "inquiry_approval",
  { ...entry(), id: id(), digest: str(), disclosure: str(), recipient: str(), channel: str() },
  (t) => [
    revisionLink(t),
    unique().on(t.inquiry, t.revision),
    unique().on(t.inquiry, t.revision, t.id, t.recipient),
    foreignKey({
      columns: [t.inquiry, t.recipient],
      foreignColumns: [inquiries.id, inquiries.recipient],
    }).onDelete("cascade"),
  ],
);
export const deliveries = table(
  "inquiry_delivery",
  {
    ...entry(),
    id: id(),
    recipient: str(),
    channel: str(),
    approval: str(),
    token: str().unique(),
    status: str(),
    attempts: integer().notNull(),
    attempted: stamp(),
    completed: stamp(),
  },
  (t) => [
    unique().on(t.inquiry, t.revision),
    index().on(t.recipient, t.created),
    index().on(t.created),
    foreignKey({
      columns: [t.inquiry, t.revision, t.approval, t.recipient],
      foreignColumns: [
        inquiryApprovals.inquiry,
        inquiryApprovals.revision,
        inquiryApprovals.id,
        inquiryApprovals.recipient,
      ],
    }).onDelete("cascade"),
    check(
      "internal_delivery",
      sql`${t.channel}='INTERNAL_MARKETPLACE' and ${t.status}='DELIVERED' and ${t.attempts}=1`,
    ),
  ],
);
export const replies = table(
  "inquiry_response",
  { ...entry(), id: id(), number: integer().notNull(), payload: jsonb().notNull(), request: str() },
  (t) => [revisionLink(t), unique().on(t.inquiry, t.number), unique().on(t.inquiry, t.request)],
);
export const threadEvents = table(
  "inquiry_event",
  { ...entry(), id: id(), kind: str(), side: str(), audience: str(), body: jsonb().notNull() },
  (t) => [
    revisionLink(t),
    index().on(t.inquiry, t.created, t.id),
    uniqueIndex("offer_recheck_identity")
      .on(t.inquiry, sql`(${t.body}->>'key')`)
      .where(sql`${t.kind}='OFFER_RECHECK'`),
  ],
);
export const notices = table(
  "scout_notice",
  {
    event: str().references(() => threadEvents.id, { onDelete: "cascade" }),
    uid: uid(),
    org: tenant(),
    created: stamp(),
    seen: time(),
  },
  (t) => [
    primaryKey({ columns: [t.event, t.uid, t.org] }),
    index().on(t.org, t.uid, t.created, t.event),
    foreignKey({ columns: [t.org, t.uid], foreignColumns: [members.org, members.uid] }).onDelete(
      "cascade",
    ),
  ],
);

// Append-only application revisions, scoped to the confirmed buyer snapshot.
export const coalitionPlans = table(
  "coalition_plan",
  {
    ...matchingTarget(),
    id: id(),
    revision: integer().notNull(),
    lifecycle: str(),
    digest: str(),
    body: jsonb().notNull(),
  },
  (t) => [
    confirmedLink(t),
    unique().on(t.org, t.brief, t.number, t.revision),
    check("coalition_revision", sql`${t.revision}>0 and ${t.lifecycle} in ('reviewed','archived')`),
  ],
);

// Immutable buyer hypotheses. Trace rows are rebuilt under current permissions.
export const simulationRuns = table(
  "simulation_run",
  {
    ...matchingTarget(),
    id: id(),
    plan: integer().notNull(),
    revision: integer().notNull(),
    request: str(),
    stamp: str(),
    digest: str(),
    body: jsonb().notNull(),
  },
  (t) => [
    foreignKey({
      name: "simulation_plan_fk",
      columns: [t.org, t.brief, t.number, t.plan],
      foreignColumns: [
        coalitionPlans.org,
        coalitionPlans.brief,
        coalitionPlans.number,
        coalitionPlans.revision,
      ],
    }).onDelete("cascade"),
    unique().on(t.org, t.brief, t.number, t.plan, t.revision),
    unique().on(t.org, t.request),
    check("simulation_positive", sql`${t.revision}>0 and ${t.plan}>0`),
  ],
);

// Append-only buyer analysis. References are rechecked on every read.
export const alternativeRuns = table(
  "alternative_run",
  {
    ...matchingTarget(),
    id: id(),
    plan: integer().notNull(),
    revision: integer().notNull(),
    request: str(),
    stamp: str(),
    digest: str(),
    body: jsonb().notNull(),
  },
  (t) => [
    foreignKey({
      name: "alternative_plan_fk",
      columns: [t.org, t.brief, t.number, t.plan],
      foreignColumns: [
        coalitionPlans.org,
        coalitionPlans.brief,
        coalitionPlans.number,
        coalitionPlans.revision,
      ],
    }).onDelete("cascade"),
    unique().on(t.org, t.brief, t.number, t.plan, t.actor, t.revision),
    unique().on(t.org, t.request),
    check("alternative_positive", sql`${t.revision}>0 and ${t.plan}>0`),
  ],
);

// Actor-scoped commercial review. Rebuild decisions from the pinned response.
export const negotiationRuns = table(
  "negotiation_run",
  {
    ...matchingTarget(),
    id: id(),
    inquiry: str(),
    response: integer().notNull(),
    session: str(),
    revision: integer().notNull(),
    request: str(),
    digest: str(),
    stamp: str(),
    body: jsonb().notNull(),
  },
  (t) => [
    confirmedLink(t),
    foreignKey({
      name: "negotiation_response_fk",
      columns: [t.inquiry, t.response],
      foreignColumns: [replies.inquiry, replies.number],
    }).onDelete("cascade"),
    unique().on(t.org, t.actor, t.session, t.revision),
    unique().on(t.org, t.request),
    check("negotiation_positive", sql`${t.revision} between 1 and 100 and ${t.response}>0`),
  ],
);

// Private, buyer-initiated discovery objectives and immutable run revisions.
export const discoveryObjectives = table(
  "discovery_objective",
  {
    id: str().default(sql`gen_random_uuid()::text`),
    org: tenant().notNull(),
    brief: str().notNull(),
    number: integer().notNull(),
    actor: uid().notNull(),
    revision: integer().notNull(),
    request: str().notNull(),
    digest: str().notNull(),
    body: jsonb().notNull(),
    created: stamp(),
  },
  (t) => [
    confirmedLink(t),
    primaryKey({columns:[t.id,t.revision]}),
    unique().on(t.org, t.brief, t.number, t.actor, t.id, t.revision),
    unique().on(t.org, t.actor, t.request),
    index().on(t.org, t.brief, t.number, t.actor, t.created),
    check("discovery_objective_positive", sql`${t.revision} between 1 and 1000000`),
  ],
);
export const discoveryRuns = table(
  "discovery_run",
  {
    id: id(),
    org: tenant().notNull(),
    brief: str().notNull(),
    number: integer().notNull(),
    actor: uid().notNull(),
    objective: str().notNull(),
    objectiveRevision: integer().notNull(),
    revision: integer().notNull(),
    request: str().notNull(),
    stamp: str().notNull(),
    digest: str().notNull(),
    body: jsonb().notNull(),
    created: stamp(),
  },
  (t) => [
    confirmedLink(t),
    foreignKey({
      name: "discovery_run_objective_fk",
      columns: [t.org, t.brief, t.number, t.actor, t.objective, t.objectiveRevision],
      foreignColumns: [discoveryObjectives.org, discoveryObjectives.brief, discoveryObjectives.number, discoveryObjectives.actor, discoveryObjectives.id, discoveryObjectives.revision],
    }).onDelete("cascade"),
    unique().on(t.org, t.actor, t.request),
    unique().on(t.org, t.objective, t.objectiveRevision, t.revision),
    index().on(t.org, t.brief, t.number, t.actor, t.created),
    check("discovery_run_positive", sql`${t.objectiveRevision}>0 and ${t.revision} between 1 and 1000000`),
  ],
);

// Scheduled discovery keeps the durable queue and the publication fence in PostgreSQL.
const instant = () => bigint({mode:"number"});
export const watches=table("watch",{
  id:id(),org:tenant().notNull(),actor:uid().notNull(),state:str().default("draft"),
  revision:integer().notNull(),generation:integer().notNull(),approved:integer(),
  expiry:instant().notNull(),due:instant(),lastslot:instant(),skipped:integer().notNull().default(0),
  reason:text(),created:stamp()
},t=>[index("watch_owner").on(t.org,t.actor,t.created),index("watch_due").on(t.state,t.due),
 check("watch_approval",sql`state in ('draft','active','paused','review','expired','archived') and (state<>'active' or (approved is not null and approved=revision))`)]);
const watchKey=()=>str().references(()=>watches.id,{onDelete:"cascade"});
export const watchVersions=table("watch_revision",{
  intent:watchKey(),revision:integer().notNull(),definition:jsonb().notNull(),stamp:str(),created:stamp()
},t=>[primaryKey({columns:[t.intent,t.revision]})]);
export const watchRequests=table("watch_request",{
  org:tenant().notNull(),actor:uid().notNull(),request:str(),digest:str(),response:jsonb().notNull(),created:stamp()
},t=>[primaryKey({columns:[t.org,t.actor,t.request]})]);
export const occurrences=table("occurrence",{
  id:id(),intent:watchKey(),revision:integer().notNull(),generation:integer().notNull(),
  kind:str(),slot:instant().notNull(),identity:str(),state:str().default("queued"),ready:instant().notNull(),
  fence:integer().notNull().default(0),lease:instant(),owner:text(),reason:text(),finished:instant(),admitted:instant().notNull()
},t=>[
  foreignKey({columns:[t.intent,t.revision],foreignColumns:[watchVersions.intent,watchVersions.revision]}).onDelete("cascade"),
  unique().on(t.intent,t.identity),
  uniqueIndex("one_open_occurrence").on(t.intent).where(sql`state in ('queued','running','retry')`),
  index("queue_due").on(t.state,t.ready),index("queue_recovery").on(t.state,t.lease),
  index("queue_history").on(t.intent,t.admitted)]);
const jobKey=()=>str().references(()=>occurrences.id,{onDelete:"cascade"});
export const attempts=table("watch_attempt",{
  job:jobKey(),fence:integer().notNull(),owner:str(),started:instant().notNull(),beat:instant().notNull(),
  finished:instant(),reason:text(),units:integer().notNull(),reserved:integer().notNull(),epoch:integer().notNull()
},t=>[primaryKey({columns:[t.job,t.fence]}),index("attempt_window").on(t.started)]);
export const outcomes=table("watch_result",{
  job:jobKey().primaryKey(),at:instant().notNull(),run:str().unique(),body:jsonb(),digest:str(),
  comparable:boolean().notNull(),baseline:text(),changes:jsonb(),notice:boolean().notNull(),ack:instant()
},t=>[index("watch_retention").on(t.at)]);
export const watchOps=table("watch_ops",{
  id:str().primaryKey(),stopped:boolean().notNull().default(false),epoch:integer().notNull().default(1),
  worker:instant(),scheduler:instant(),lasttenant:text(),lastclaim:text(),
  stale:integer().notNull().default(0),duplicates:integer().notNull().default(0)
});
