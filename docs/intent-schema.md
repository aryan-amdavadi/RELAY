# Intent schema

The source of truth is `src/domain/intent/schemas.ts` with field names and category rules in `src/domain/procurement/categories.ts`.

| Record | Contract |
| --- | --- |
| Input | Caller-supplied unique ID, original description and ISO UTC reference instant |
| Intent | Original and normalized text, language hints, keyed fields, constraints, corrections, deferrals, privacy flags, assessment, revision, creation and update instants, confirmation |
| Field | Identifier, matched text, display value, extraction method, verification state, confirmation requirement and a list of facts |
| Fact | Value, priority, operator, unit, evidence, optional explanation, typed INR amount, quantity or resolved date |
| Evidence | Exact source substring with zero-based, end-exclusive UTF-16 offsets into the unchanged original |
| Question | Field, required flag, prompt, control kind and choices |
| Conflict | Severity, affected fields, available source evidence, explanation and proposed action |
| Revision | Unique ID, timestamp, action, snapshot, changed field IDs and optional restoration source |

Single-code-unit digit and whitespace substitutions preserve source offsets. Collapsed whitespace is for normalized display only. Corrections supersede extraction for their field and carry no invented quotation. The original matched text remains on the field. Empty fields have unknown verification. Constraints retain mandatory, preferred, optional, excluded and unknown priorities.

Revision 1 is the analyzed draft. Editing, answering, deferring, confirmation and restoration append snapshots. Restoring reopens the chosen version for review, leaving all earlier revisions available. Analyzing changed source text or starting a manual review starts another history. This describes guest history. Authenticated orders follow [persistent revisions](revision-history.md).
