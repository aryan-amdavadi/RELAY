# Revision history

The parent version advances for mutable drafts, archive operations and meaningful edits. A separate contiguous revision number advances only when a snapshot is appended. A row lock and expected version guard the write. Replaying an old version returns a conflict. Duplicate creation requests reuse the creator-scoped request ID.

Each revision stores actor, tenant, requirement, time, origin, changed field names, optional restoration source and a schema-1 intent snapshot validated by Zod. Confirmation has an additional relational record. Server-side compilation and revision operations determine all metadata. The UI retrieves two selected snapshots plus at most 20 metadata rows up to the selected end revision. Restoration appends an unconfirmed version. The service never updates an old snapshot.

On stale text saves, compare the latest text with the local editor. Choose saved lines, manually adjust the merged text and reapply, use latest, or save a private copy. Stale structured actions require refreshing the latest revision and repeating the action. There is no automatic merge of conflicting structured corrections.

History follows the parent record. Archive retains all revisions. Personal data deletion cascades to private records and snapshots. Shared records and their history remain with the organization and deleted actor references become null. There is no timed purge or database-level write-once storage.
