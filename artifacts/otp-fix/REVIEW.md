# DGM Forward OTP delivery fix

Implemented on `fix/otp-delivery`, preserving the existing uncommitted UI work. No commits or deployments.

## Findings

- SMTP configuration is present and authenticates successfully when the process has outbound SMTP access. Credentials were not changed or printed.
- The restricted execution environment could not complete SMTP verification. The local backend's real OTP request timed out. The identified HMWSSB Node backend on port 5001 was restarted outside that restriction, with the fix loaded.
- Workflow OTP endpoints previously ignored `sendMail()` returning false and responded with "OTP sent" despite failure. Failed challenges remained active, blocking immediate retries via the resend cooldown.
- DGM-created draft forwarding uses the submission OTP endpoint. That path inconsistently ignored the configured development mailbox, unlike the DGM verification/signature paths. It now honours `MAIL_DEV_RECIPIENT` in development; production still uses the officer's registered email.

## Changes

- `server/utils/mailer.js`: bounded overall delivery timeout, DNS timeout, recipient-acceptance check, transport cleanup and sanitized delivery logging. No credentials or code are returned in errors.
- `server/utils/otpDelivery.js` (new): shared delivery result handling; remove only the exact undelivered challenge by estimate, user, purpose and code hash. Fail with an actionable error instead of false success.
- `server/controllers/workflowController.js`: check delivery before returning success/logging the development OTP; consistent development recipient for draft forwarding. Approval, role/location checks, signing, expiry, attempts and successful-request cooldown remain unchanged.
- `server/tests/otp-delivery.test.js` (new): isolated regression tests. No real SMTP or database changes in the test suite.

No client files, database schema, billing flow or delete/restore flow were changed for this DGM fix. Other pre-existing OTP issues in billing/delete/restore were identified during inspection but were not included after the user narrowed the failure to DGM Forward.

## Evidence

- **28 unit checks passed, 0 failed**: accepted/failed delivery, SMTP authentication failure, rejected recipient, missing configuration/recipient, hung transport, challenge cleanup, all seven workflow OTP request handlers, DGM permission/cooldown, and development/production draft recipients.
- **4 Playwright checks passed, 0 failed**: DGM failure message, successful retry, mobile modal layout and no approval writes/runtime errors. These UI checks mock delivery responses and send no extra emails.
- Syntax checks and `git diff --check` passed.
- **Live DGM request:** `POST /api/workflow/3406/approve/request-otp` returned HTTP 200 in 6.5 seconds after SMTP accepted the message to `k****************a@gmail.com`. The estimate remained `Submitted`, owner `2`, version `15` before and after. No OTP verification or forwarding was performed.
- The live code was not read or exposed. Gmail inbox arrival cannot be independently verified here; SMTP acceptance is the verified delivery boundary. The user must check Inbox/Spam and use Resend if the five-minute code expires.
- `client/src/index.css` still matches SHA256 `acdf8b4c3712dd195a623c5e4c7b7ce598211c97a392313a70d8df7bf7a18c05`.

Artifacts: `live-dgm-request.json`, `unit-tests.log`, `ui-checks.json`, `dgm-delivery-failure.png`, `dgm-delivery-success.png`, `dgm-otp-mobile.png`.

Guidance consulted: [project-required AWS secret safety](https://github.com/aws/agent-toolkit-for-aws/blob/main/plugins/aws-core/skills/aws-secrets-manager/SKILL.md) and [Nodemailer SMTP transport](https://nodemailer.com/smtp). No Secrets Manager values were retrieved.
