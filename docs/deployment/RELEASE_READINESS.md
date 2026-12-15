# WMS release readiness

Release review: 8 December 2026. This is a release candidate, not evidence of a live deployment.

## Recorded local results

- Full isolated backend regression: **519 passed, 0 failed**; full isolated browser journeys: **9 passed, 0 failed**, including the end-to-end workflow through recorded cheque issuance.
- After the final permission-cache correction: **50 targeted security/permission/report tests passed**, followed by **8 estimate-to-cheque checks passed** and **2 compiled-production browser tests passed**. These overlap the full suite and must not be added into a unique-test total. The full regression snapshot preceded that last RBAC correction; the targeted checks and complete financial journey exercised the corrected code.
- Fresh deployment rehearsal: **59 migrations**, repeated migration no-op, altered checksum rejected, one-time administrator bootstrap verified, **no business records seeded**, disposable database removed.
- Both saved production dependency audits report **0 known vulnerabilities**. This is the registry audit result at review time, not a guarantee of absence of vulnerabilities.
- Frontend production build passed. Vite reports a main-chunk size warning (about 521 kB before gzip); this is a performance follow-up, not a passing runtime-security assertion.
- Read-only source inventory: **5 estimates, 3 tenders, 0 bills, 128 role-permission assignments**. Existing uncommitted work is preserved.

## Approved operating model

WMS manages its own internal procurement. No official Telangana eProcurement API integration or official procurement certification is represented. Existing staff permissions and internal tender behavior remain authoritative.

The user explicitly kept production contractor registration review disabled. Accordingly, production registration, external bidding and laboratory routes are disabled at the backend, and the compiled frontend excludes their navigation and routes. No production `contractor.review` grant is added. Independent public contractor onboarding is therefore **not part of this release**. It must not be advertised as an available service. The old isolated synthetic workflow remains a development test harness, not a production procurement channel.

## Changes and verification

| Defect or risk | Release change | Evidence |
|---|---|---|
| Active sessions retained stale account, role or scope claims | Every protected request reloads persisted active identity and permissions; request-local reuse avoids duplicate lookups | `server/tests/deployment-security.test.js`, existing permission and report tests |
| Inactive roles or users could retain API access | Fail closed on inactive account/role and database authorization failures | Direct API tests covering notifications, estimates and role administration |
| Process permission cache could retain revoked grants; legacy middleware could fail open | Protected middleware uses current request grants, controller checks query current grants, and authorization errors deny access | Cache-primed revocation and database-outage regression cases |
| Development procurement could appear in a release build | DEV-only UI gate; production API gate independent of old feature flag | Production denial test and compiled-browser smoke suite |
| Production could start with incomplete configuration | Startup checks explicit database, signing, SMTP, HTTPS origin and proxy configuration before migration/start | Configuration acceptance and rejection tests |
| Invalid JSON, invalid login types and rejected CORS caused generic failures | Consistent 400/403 responses; normalized API errors and JSON 404 | Actual HTTP request tests |
| Expired login lockout immediately recurred | Expired counter resets before a new attempt | Controlled clock boundary test |
| Vulnerable runtime packages | Compatible dependency patches and narrowly scoped ExcelJS transitive overrides; ExcelJS retained | Saved npm audit JSON; real workbook roundtrip and offline email MIME test |
| Migrations lacked concurrency protection and checksums | Dedicated connection, advisory lock, per-file transaction and checksum tracking | Fresh database rehearsal, repeated migration and altered-checksum rejection |
| Historic migration created an unusable active administrator placeholder | Additive migration 057 disables only the exact invalid placeholder | Fresh setup and bootstrap rehearsal; configured users are preserved |
| No safe first-account setup without demo seeds | One-time production bootstrap using existing SoRAdmin role; refuses existing configured users | First-account creation and repeated-bootstrap rejection |
| Process could continue after an unhandled failure | Draining readiness, bounded graceful shutdown and pool closure | Code review; container signal rehearsal remains required |

Raw evidence is under `artifacts/deployment-readiness`, `artifacts/procurement-lab` and `artifacts/reports-analytics`. Consult `TEST_CASES.md` for reproducible commands and final result locations. Existing estimate-to-cheque testing and role responsibilities are documented in `docs/workflow/WMS_Estimate_to_Cheque_Test_Report_and_User_Guide.docx`.

## Production packaging

Use **only** `docker-compose.production.yml` as the explicit Compose file. The legacy compose file, local override, demo setup commands and seed scripts are not production installation instructions. The production package includes schema migrations and the first-admin bootstrap, excludes test fixtures and demo seed scripts, runs the API as the unprivileged Node user, and persists database, upload and signing-key volumes. Only a loopback web listener is published; PostgreSQL and API ports are private.

Have the deployment operator supply a private environment file based on `.env.production.example`. Do not commit it, print resolved Compose configuration, or put passwords in command arguments. The PostgreSQL URL must use service host `db` and match the supplied database configuration; URL-encode connection credentials. Use a unique strong JWT signing value and working SMTP account. All browser API traffic uses the same public HTTPS origin.

Validate and build from the repository root:

```text
docker compose --env-file .env.production -f docker-compose.production.yml config --quiet
docker compose --env-file .env.production -f docker-compose.production.yml build --pull
docker compose --env-file .env.production -f docker-compose.production.yml up -d
docker compose --env-file .env.production -f docker-compose.production.yml ps
```

Place a trusted HTTPS reverse proxy in front of `127.0.0.1:8080` (or the configured WMS_HTTP_PORT). Configure DNS, a valid TLS certificate and trusted forwarded headers. `TRUST_PROXY=2` assumes exactly TLS edge -> bundled Nginx -> API. Confirm the real topology; do not expose a shorter or untrusted path with the same hop count. Keep database and API inaccessible from public networks. Configure HSTS at the HTTPS edge after confirming HTTPS operation.

Fresh installation: migrations run automatically before API startup. Provision the initial administrator through the deployment platform's private runtime environment, supplying `BOOTSTRAP_ADMIN_NAME`, `BOOTSTRAP_ADMIN_USERNAME`, `BOOTSTRAP_ADMIN_EMAIL`, `BOOTSTRAP_ADMIN_PASSWORD` (16-72 characters), then run the following inside a one-time server container with those variables explicitly injected through the platform. They are intentionally not permanent server-service variables:

```text
node scripts/bootstrap-admin.cjs
```

Remove bootstrap configuration after success. Never run demo seeds. An existing installation must retain its existing accounts, role grants, master data and history. A fresh installation needs organization, scope, staff and approved SoR master data from the organization before estimate preparation. Do not invent hierarchy, rates or approval rules. First-admin setup does not import those records.

## Backup, rollout and recovery

1. Record the deployed application revision and image digests. Put the service into a maintenance window and stop writes.
2. Take an operator-managed PostgreSQL custom-format backup and consistent backups of uploads and signing-key volumes. Protect backup access and verify restoration into a separate database. Existing signing keys must survive upgrades.
3. Rehearse all pending migrations against that restored copy before applying them to production. Historical migrations with no stored checksum remain unverified; the migration runner does not invent historical checksums. Never edit an applied migration to resolve a mismatch.
4. Start the release, check `/api/health/live` and database-backed `/api/health/ready`, then perform role-specific acceptance checks below. Watch application errors, database load and SMTP delivery.
5. If validation fails, stop writes, preserve failure evidence and restore the matched database/uploads/keys snapshot with the previous application image. Application rollback alone may be unsafe after a schema migration. Do not run `down -v` against production volumes.

## Acceptance gates still requiring deployment evidence

- Docker Engine is not available in the current workspace. Compose interpolation was validated with synthetic configuration, but container builds, Nginx execution, volume ownership and shutdown signals have not been verified here.
- Production DNS/TLS, reverse-proxy topology, real SMTP delivery, outbound restrictions, backups/restoration, monitoring and operational access must be tested in the target environment. No external email was sent by the isolated suite.
- Test an admin-updated email on a real authorized staff account: request an estimate-action OTP, confirm the newly registered mailbox receives it, and verify the old mailbox receives none. Do not expose OTPs in logs. Phone updates do not imply SMS delivery unless an actual approved SMS integration is present.
- Verify eight report types and PDF/Excel downloads using actual production role/scope combinations; include unauthorized direct URLs and geographic boundaries. Confirm record counts and money against approved database records.
- Follow estimate preparation -> authorized approvals -> tender -> existing internal award/agreement sequence -> measured work -> bill -> finance desks -> cheque record, using an approved controlled acceptance dataset. Never insert test payments into official records.
- A cheque-issued application record does not prove bank settlement. No banking integration, official eProcurement API or DSC compliance certification is claimed.
- Before external contractors can use WMS, obtain approval for the production review policy and implement/retest the independent contractor lifecycle. Review is disabled by explicit user decision.

Release approval should be based on these target-environment results. Passing local tests alone is insufficient to declare a live production service ready.
