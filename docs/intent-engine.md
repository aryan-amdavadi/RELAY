# Intent engine

The browser calls the deterministic compiler on analysis and explicit revision actions. Input is limited to 4,000 UTF-16 code units, 100 extracted facts and 120 facts after corrections. Individual answers accept 300 characters. Split complex orders instead of submitting a catalogue. No parsing runs while typing.

## Supported language

English patterns cover the six categories in the registry, a limited city list, material, construction, colors, dimensions, finishing, packaging, artwork and printing. Hinglish includes “alag naam”, “din”, “ke andar” and “chahiye”. Selected Hindi and Gujarati terms include gift boxes, local numerals, some locations, printing, rupees and days. Hints use script and vocabulary. This is a vocabulary matcher with limited negation and clause handling. It cannot translate arbitrary sentences, reliably identify unfamiliar cities or separate multiple jobs. The original text remains visible. Choose **Show all fields** to specify missed details.

## Numbers and time

- Rupees, Rs., INR, k, thousand, lakh and crore use the existing safe integer paise conversion. Indian grouping is supported. The engine checks currency codes and symbols, and avoids treating recognized quantities as INR. Local shorthand assumes INR. Unsupported currencies require manual conversion outside RELAY.
- Under, below and less than are strict. Within, at most and up to are inclusive. A stated amount needs an operator. Around is a preference. Minimum, exact, range and unit prices remain distinct. A derived base amount has no assumed setup, tax or shipping coverage.
- Counts, sets, pairs, packs, dozens, boxes, kg, g, litres and metres keep unit context. Kilograms normalize to grams. Packs of a known size and dozens retain their structure alongside the item count.
- The injected creation instant determines the Kolkata date. Days and weeks are calendar offsets. The parser recognizes tomorrow, ISO dates, English month names with a year, unambiguous day-first dates, before, by, on or before and explicit ranges. Check production, event, approval and dispatch fields independently. Past, ambiguous and business-day expressions need review. The clock stays fixed for a draft. Recheck dates before later use.

## Privacy

Guest descriptions and revisions stay in page memory unless the buyer explicitly imports the text. Authenticated workspaces follow the [persistence rules](requirement-persistence.md). Guest analysis uses no persistent storage, analytics, supplier contact or model requests. In the guest editor, **Clear** discards the current draft and review history. Refreshing or analyzing a different brief also loses that history. The warning looks for email, Indian phone patterns, address cues, recipient list headings and payment-like tokens. False positives can be dismissed or corrected. False negatives are possible, especially for free-form names and multilingual addresses. No automatic redaction occurs. Avoid real sensitive data. Playwright uses synthetic fixtures with traces disabled.
## Phase 05

Saved editable briefs expose the procurement copilot. The original compiler anchors relative dates to creation, keeps Indian rupee amounts in integer paise and preserves corrections. Added plain shirt quantities, hazar and hazaar, lac, Hindi and Gujarati scales and selected inclusive ceiling phrases. The parser recognizes examples in mixed scripts. It does not translate specifications. See [review and reconciliation](intelligence-gateway.md).
