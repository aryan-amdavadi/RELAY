# Provider boundary

The browser uses the pure local compiler directly. The server-side `ProviderRegistry` and asynchronous `IntentProvider` interface are integration preparation. The only registered provider is deterministic. No endpoint, model SDK, credential or hosted request exists.

Providers return unknown data. The registry parses strict input and intent schemas, checks identity, source spans and unconfirmed state, and requires a deterministic round-trip match. Malformed, altered or self-confirmed output fails closed. A future model cannot currently introduce different suggestions. Introduce a separate, validated suggestion channel with source verification and buyer review before enabling such additions. Keep credentials server-side and require an explicit privacy decision before transmitting anything.

No provider may confirm, alter verified quotes, change mandatory decisions, contact suppliers, approve outreach, order, pay or trigger external effects. The evaluator consumes buyer-reviewed constraints independently.
