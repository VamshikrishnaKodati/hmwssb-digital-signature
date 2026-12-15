# Security and channel model

Design proposal, not a deployed control claim. Actual grants are in [PERMISSION_MATRIX.md](PERMISSION_MATRIX.md); reproduced and static gaps are in [GAP_ANALYSIS.md](GAP_ANALYSIS.md).

## Trust boundaries

| Boundary | Required rule | Current evidence / limitation |
|---|---|---|
| Visitor → public API | Explicit PRACTICE publication and allowlisted fields; no staff token required or accepted as special authority | No current public tender API; staff preview is not a safe replacement |
| Contractor → account API | Dedicated issuer/audience/key, active account, verified test email, ownership; no Designation claim grants staff powers | Current generic JWT is staff-only in intended use but lacks external audience rejection |
| Contractor → submission | Approved reviewed profile version, tender-specific requirements, owned valid documents, current publication, time/state/unique checks | Current staff-on-behalf submission trusts supplied contractor identity by design |
| Staff → review API | Fresh active staff/role and explicitly approved review permission; audit reason/version | Reviewer role and new permission assignments are **not approved** |
| Staff → procurement commands | Existing permission, configured authority, current state and entity ownership/scope as applicable | Shared legacy middleware is not universally fail-closed; per-controller behavior differs |
| Document → browser | Opaque owned object reference; category/phase check; safe filename, content type, size and disposition | Metadata paths and legacy document blobs are not a private external document subsystem |
| Practice → official | Environment, database, IDs, storage, sessions and result channels separated; official gate disabled | No authorized official API available; no guessed endpoint permitted |

Staff authentication must explicitly reject contractor tokens even where legacy JWTs need compatibility. Contractor endpoints must reject staff tokens as contractor identities. Never populate Users with contractor shadow accounts or forge SubmittedBy/UploadedBy staff IDs. Use distinct actor references and audit kinds. New policy checks fail closed on DB/identity/permission errors; no `next()` fallback grants access.

## Authorization and geography

Keep current Manager/DGM/GM/CGM organization assignments, creator historical access and deliberate DOP board-wide scope. CurrentOwner is a workflow authority signal, not ownership of a contractor profile. A public channel never uses a missing Designation as a board-wide default. All record lookups constrain account, channel and publication in the query before returning details. Staff review/financial access is a specific approved grant plus phase/authority, not a guessed designation.

The role matrix is a snapshot of the actual 128 DB links, not a proposal to expand any role. Role administration remains controlled by its existing staff route. Separate token audiences, revised document projections and current-active-account checks are proposed security work, subject to compatibility review.

## Confidentiality

Technical and financial objects are separate. Before approved financial opening, no financial amount, content-bearing file, storage path, raw legacy Documents field or equivalent value may appear in an unauthorized list, opening response, technical update, export, log, notification, HTML, browser state or direct object request. Contractor own receipts are private; other bidders see no receipt, filenames or bid IDs through guessed identifiers. Financial access remains conditioned on an approved phase/actor rule even if a grant exists.

The public result projection is separately reviewed; an internal TenderEvaluation JSON ranking is not automatically public. Department FAQ descriptions of participant/EMD confidentiality are reference observations, not proof the WMS already seals identities. Decide required identity sealing and decryption/quorum behavior before enabling the corresponding training feature.

## Sessions, abuse and upload controls

Existing login uses bcrypt, JWT expiry, in-process attempt limits and login audit. A new public surface needs consistent register/login/verification/reset/upload/submission limits, enumeration-resistant responses, single-use hashed challenges and revocation/disable behavior. Cookie-based external sessions with Secure/HttpOnly/SameSite and CSRF controls are a design option to approve, not a claim that current localStorage sessions have changed. If bearer tokens are selected, separately approve storage/XSS exposure and audience validation. Production secrets are not collected in this report.

Validate extension, declared MIME, actual bytes and maximum length; reject dangerous or mismatched content; generate storage names; prevent path traversal, executable delivery, cross-account attachment, arbitrary URL fetching and oversized JSON. Do not accept FilePath from contractors. Exact file-type/size/retention rules and malware inspection availability are D10. Do not claim a file was scanned when no scanner ran. Keep files private by default, with downloads authorized afresh. Never install the official portal's signing software as part of this project research.

## Audit, transaction and idempotency

Record actor kind/ID, channel, entity/version, event, timestamp, correlation key and decision reason without passwords, OTPs, tokens or confidential financial contents in generic logs. Existing audit records are database rows, not demonstrated tamper-proof storage. The proposed new receipts/reviews/audit events are append-only under application and DB privileges; a content hash is not a legally valid signature or protection from an omnipotent database administrator.

Atomic submission includes bid, immutable attachments, receipt, audit and notification intent. Unique contractor/tender and idempotency constraints cover simultaneous requests. Retrying a failed request must not discover an accepted partial bid. Test failures after each write and commit/response ambiguity. Notifications can retry after commit without changing acceptance. Close and submission must serialize on the same tender/publication boundary with the approved server-time rule.

## Practice-only and official boundaries

Every public page names WMS Procurement Lab and displays the training-only notice. Use fictional companies, test mailboxes, synthetic certificates, simulated EMD/payment and simulated signing. No real tender notices, identity uploads, money collection, government endorsement, legal-DSC claim or official award claim. Do not copy the official portal's government visual identity.

Official research in this discovery used public pages and published guides. No official login, account creation, registration submission, bid, password-reset request or restricted data access occurred. The official API's existence, operations, schema, authentication, sandbox, callback signing and data-sharing permission remain unverified. A future adapter requires those facts plus explicit authorization. Manual reference entry also needs an approved reviewer, evidence validation and clear unverified/verified status; it must not trigger official operations.

## Release acceptance

Require fresh-identity and cross-audience denials; 16-role regression without expanded grants; all public allowlist/draft-exposure and cross-account tests; document confidentiality across every response and storage path; deadlines and concurrent submission/closing; rollback/idempotency; safe upload handling; private-file backup/restore; dependency and configuration review; keyboard/mobile checks; numerical reconciliation and complete recorded test outcomes. The five reproduced gaps are blocking reuse of those paths for external exposure. Historical SLA/role/timestamp gaps remain unavailable, not retrospectively fabricated.
