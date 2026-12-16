# Private evidence vault

Select a capability and optionally a related machine. Identify the specific claim, document type, source, description, observation date, expiry and optional issuer. Use only synthetic scans with simple alphanumeric file names. Evidence stays private. Never open an untrusted download on the assumption that RELAY scanned it.

The multipart endpoint checks session, actor, host, origin, organization, manager rights, expected revision and related records. It limits the stream and accepts PNG images up to 2 MiB and four megapixels. Validation checks the extension, declared MIME type, signature, chunk sizes, CRCs, image header, selected non-interlaced 8-bit formats, bounded inflation and row filters. Only a short list of metadata chunks is accepted. PDFs, executable formats, scripts, archives and remote URLs are unsupported. See [OWASP upload guidance](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html) for background.

Local storage uses random UUID keys under ignored .relay, separate development and test folders, restricted permissions, exclusive writes and no-follow reads. The server stores SHA-256 digests in PostgreSQL, rechecks authorization and integrity on download and responds as an attachment with no-store and nosniff. An assigned reviewer may inspect only the granted proof. Playwright allocates a run-specific directory and removes that directory on teardown.

There is no malware scanner. Filesystem operations and SQL commits are not one atomic resource. Interrupted writes can leave orphaned objects. Provide private production storage, quarantine, malware scanning, reconciliation, retention, erasure, encrypted backups and recovery tests before any launch.
