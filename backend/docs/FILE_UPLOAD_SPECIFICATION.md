# File upload specification and implementation status

## Current state

The chat composer sends `multipart/form-data` with one or more `files` fields to `POST /api/v1/answers`. The Backend accepts JSON only and returns 400 for multipart. No storage bucket, antivirus scanner, extraction service or AI document ingestion is configured. Upload is not implemented.

## Safe target

Prefer an authenticated upload endpoint returning an opaque file id:

- `POST /api/v1/conversations/:id/attachments` (multipart, one file per request) after owner check.
- Allow PDF, DOCX and TXT only after actual parser/scanner support is deployed. Enforce configurable byte limit, count limit, extension allowlist, MIME plus file-signature checks, and archive/decompression limits for DOCX.
- Generate storage key server-side; keep object storage private; encrypt in transit and at rest; never use original filename as path. Store owner, conversation, detected type, digest, size, status and timestamps.
- Quarantine first. Mark `ready` only after scanning and extraction succeed; otherwise `failed`. Do not imply the document has been legally verified or AI-analyzed.
- Download only through owner-authorized Backend route or short-lived signed URL after ownership check. Delete object and metadata together under a defined retention policy.
- Never put raw file bytes, extracted legal text, signed URLs or filenames with personal data in logs.

The chat request should then reference authorized attachment IDs. The Backend must resolve and stream only those objects to a configured AI service. Current inline `files` multipart contract must remain disabled or return an explicit unsupported response until this work exists.

## Status

Not implemented; no files were accepted or stored during this audit.
