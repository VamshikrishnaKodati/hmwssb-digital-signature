# Portal presentation terminology

Updated 8 December 2026 at the user's request to remove repetitive "fictional" and "practice" wording from application labels.

The engineering specification still defines an isolated, non-binding implementation. This is a presentation update, not an official integration, authority change, historical rewrite or permission expansion. One discreet **Demonstration environment · Non-binding records** notice identifies the environment; published documents and stored receipts retain their original disclosure and evidence.

| Previous application label | Updated label |
|---|---|
| WMS Procurement Lab | WMS Procurement Portal |
| Fictional procurement practice | Tender notices and contractor services |
| Find a practice tender | Tender notices |
| Register fictional company | Contractor registration |
| Fictional company name | Company name |
| Fictional email | Email address |
| Practice organization | Organization |
| Create practice account | Create account |
| Sign in to practice bidding | Contractor sign-in |
| Submit sealed practice bid | Submit sealed bid |
| Bid accepted / committed receipt | Bid submission receipt |
| Owned synthetic documents | My documents |
| Publish practice tender | Publish tender |
| Practice contracts | Contracts |
| Practice document reference | Document reference |
| Download unofficial practice bill | Download bill PDF |

The label and journey choices follow the specification's selected Option C: extend the existing WMS using reference concepts. See [the reference assessment](TELANGANA_EPROCUREMENT_REFERENCE.md): published tender notices, contractor registration/activation/corrections, technical/financial evidence, submission receipts, evaluation, award and contracts. The [OpenProcurement API project](https://github.com/openprocurement/openprocurement.api) was revisited as a domain/reference source, not adopted as a dependency. The official tender landing page was revisited; the information portal was unavailable to the web reader during this update. Existing recorded public/manual research supplies the remaining reference context. No official authenticated screens or undocumented APIs were used.

Ponytail, UI UX Pro Max and Unslop were applied selectively to wording, label clarity and the small environment notice. The existing navy/teal surfaces, controls and workflows remain. Unslop craft credit: [Damir Sokolovsky](https://heydamir.design/unslop), CC BY 4.0.

Important retained behavior:

- `.test` / `.example` account addresses, local verification mailbox and test-data acknowledgement remain explicit where the user needs them.
- Existing published titles, company records, immutable publication documents, historical audit events and receipt JSON are not renamed or rewritten. Known system-generated seed titles and organization labels use friendly display labels; **Published record details** retains the original issued title/organization on the notice page. Other record names pass through unchanged. This is a presentation mapping, not a change to published data or tender eligibility.
- Original `/procurement-lab` URLs, environment flags, database/table names and permission keys remain stable implementation identifiers.
- Isolated data, non-binding documents, role/organization checks, two-envelope confidentiality, transaction/deadline rules and the approved contract sequence remain enforced.

Verification: production build, targeted registration/bidding/contract backend tests and the real-API Playwright workflow. Results are recorded under `artifacts/procurement-lab`.

Executed results: **20 targeted backend tests passed**, **6 browser journeys passed**, production build passed. The local portal and mobile registration layout were reviewed after activation; `terminology-verification.json` and `portal-terminology-desktop.png` record the presentation check.
