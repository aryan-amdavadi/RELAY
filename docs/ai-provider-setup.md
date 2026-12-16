# Optional external interpretation

RELAY works locally without credentials. This phase used synthetic responses only. There was no live provider compatibility, pricing or data-processing verification. Do not enable live traffic until the owner separately authorizes disclosure and spending, reviews provider processing, residency and retention terms, and verifies the configured model and conservative maximum rates. Never paste a key into chat, source, shell arguments or client variables.

## Server configuration

Use an ignored local environment file or the server's secret store. The tracked .env.example contains empty placeholders. Restart the server after changing configuration.

| Variable | Meaning |
|---|---|
| RELAY_AI_ENABLED | Defaults off. Only the literal true permits evaluation of live configuration. |
| RELAY_AI_PROVIDER | openai |
| RELAY_AI_MODEL | Owner-selected Responses model with strict JSON schema support |
| RELAY_AI_KEY | Private credential from the authorized account |
| RELAY_AI_PRICING_VERSION | Identifier of the reviewed rate schedule |
| RELAY_AI_INPUT_MICRO and RELAY_AI_OUTPUT_MICRO | Positive integer micro-USD per token. Round upward and include all chargeable token categories. |
| RELAY_AI_MAX_INPUT_TOKENS | Positive integer up to 32,000. Allow at least 4,096 for request framing plus the serialized source byte count. |
| RELAY_AI_MAX_OUTPUT_TOKENS | Positive integer up to 4,096. Also sent as the provider output limit. |
| RELAY_AI_TIMEOUT_MS | Positive integer up to 12,000. Shorter task deadlines apply. |
| RELAY_AI_REQUEST, RELAY_AI_USER_DAILY, RELAY_AI_DAILY, RELAY_AI_MONTHLY | Positive integer server ceilings in micro-USD for one attempt, one user daily, global daily and global monthly |

The input estimate is a conservative byte allowance, not provider tokenization. Leave processing disabled when model overhead or pricing cannot be bounded. Test targets, CI and test mode force local operation. No external embedding model or endpoint override is enabled. Settings exposes configuration status and the configured model name only. Configuration cannot prove a key is valid.

## Activation after separate approval

1. Confirm the provider's [Responses API](https://developers.openai.com/api/reference/resources/responses/methods/create) and [Structured Outputs](https://developers.openai.com/api/docs/guides/structured-outputs) support and verify current pricing independently.
2. Configure the server values privately. A manager selects only necessary tasks in Settings → Intelligence, sets all four limits and saves. Each user must separately opt in.
3. On a saved editable brief or managed capability, choose the task and assisted or hybrid mode. Inspect the exact source. Remove confidential information before requesting a reading. Each attempt reserves budget. One extra attempt is possible on throttling.
4. To stop, revoke personal consent, clear workspace tasks or disable the server setting and restart. Previously submitted content remains subject to provider terms. Rotate a compromised credential at the provider.

The adapter posts structured JSON to the fixed Responses endpoint, disables redirects, requests store=false, sends no tools and validates the completed message locally. The storage flag alone offers no guarantee of zero retention. No provider call is necessary to run the evaluation lab.
