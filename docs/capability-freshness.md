# Freshness policies

Freshness is evaluated on retrieval, without cron jobs. The [policy module](../src/domain/evidence/freshness.ts) accepts an observation, reference time and review interval. These are local product assumptions. Change the constants and revalidate search and display together when changing policy.

| Observation | Review interval in days |
| --- | --- |
| Capability | 90 |
| Document | 60 |
| Machinery photograph | 30 |
| Availability and capacity | 7 |
| Profile policy reserved for future use | 180 |

The evaluator distinguishes CURRENT, REVIEW_DUE at one interval, STALE at twice the interval, EXPIRED at a hard deadline and UNKNOWN for invalid or future observations. The last seven days before expiry prompt review. Revision mismatch, dispute, rejection and revocation invalidate a claim's positive support. Dashboard review items include affected capabilities and outstanding planning observations. Vault and graph states are recomputed. Public summaries stop showing positive evidence at the earlier recheck deadline. Published availability is bounded to at most one hour and the local day end.
