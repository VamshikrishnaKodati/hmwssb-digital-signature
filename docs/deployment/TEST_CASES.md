# Release test cases

All mutation tests use disposable database copies. Test email is intercepted locally. No production data, permissions, historical SLA entries or actual payment records are rewritten.

| ID | Scenario | Expected result |
|---|---|---|
| SEC-01 | Deactivate a signed-in staff account | Subsequent protected requests return 403 |
| SEC-02 | Change persisted role while retaining old session | Old role cannot authorize administrative endpoints |
| SEC-03 | Present a token with an elevated role but ordinary persisted identity | Persisted role governs access |
| SEC-04 | Deactivate staff role or present contractor audience at staff API | 403 or 401; no data disclosure |
| SEC-05 | Attempt production external registration with legacy lab flag | 503; no registration created |
| SEC-06 | Revoke grant after warming process cache | Controller and direct API deny the revoked action immediately |
| SEC-07 | Permission lookup fails | Single/any-permission middleware returns 503; controller permission check denies |
| HTTP-01 | Invalid JSON and object-valued username | 400 with normalized error |
| HTTP-02 | Untrusted browser origin and unknown API path | 403 and JSON 404 respectively |
| OPS-01 | Readiness during drain vs liveness | Readiness 503, liveness 200 |
| OPS-02 | Missing production configuration or HTTP browser origin | Startup rejected without configuration values in errors |
| AUTH-01 | Retry after login lockout expiry | Counter reset; no immediate repeated lockout |
| DEP-01 | ExcelJS writes then reads a financial amount | Actual XLSX preserves exact test value |
| DEP-02 | Patched mailer constructs MIME offline | Actual transport produces a valid local message without external delivery |
| DB-01 | Migrate a completely empty database twice | 59 migrations; second pass applies none |
| DB-02 | Modify tracked checksum in disposable database | Migration runner rejects mismatch |
| DB-03 | Bootstrap first administrator then repeat | One configured admin; repeat rejected; no estimates/tenders/bills seeded |
| UI-01 | Load compiled assets with production CSP | Headquarters image, login and dashboard work; no runtime errors |
| UI-02 | Open disabled contractor routes in release build | Redirect to staff authentication; no registration service exposed |
| UI-03 | Mobile login | No horizontal overflow |
| REG-01 | Existing workflow and authorization suites | Existing internal business transitions and scoped access preserved |
| REG-02 | Isolated end-to-end estimate through recorded cheque issuance | Every authorized desk succeeds; forbidden/duplicate transitions fail |

Commands from the repository root:

```text
npm run build
node server/scripts/verify-fresh-release.cjs
node server/tests/run-isolated-regression.cjs --procurement-lab
node server/tests/run-isolated-regression.cjs --browser-production
node server/tests/run-isolated-regression.cjs --browser-login
```

Run ordinary isolated browser suites sequentially because they share local ports 5002 and 5175. The compiled production preview uses separate ports 5004 and 5177. The full procurement regression includes isolated synthetic contractor tests solely to preserve the development harness. Its passing result does not enable that channel in production. The compiled-browser check serves `client/dist` with the Nginx CSP and proxies a disposable test API; it is not an actual Nginx/container or production SMTP test.

Evidence:

- `artifacts/deployment-readiness/fresh-release-results.json`
- `artifacts/deployment-readiness/server-audit-after.json`
- `artifacts/deployment-readiness/client-audit-after.json`
- `artifacts/deployment-readiness/compose-results.json`
- `artifacts/procurement-lab/full-regression-results.json`
- `artifacts/reports-analytics/production-browser-results.json`
- `artifacts/reports-analytics/login-browser-results.json`

Reports are overwritten by a subsequent run. Assess the result timestamp and exit code. Preserve release evidence with the deployed revision; do not substitute a stale passing report for a failed or unfinished run.
