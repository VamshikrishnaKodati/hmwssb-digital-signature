# Telangana eProcurement and open-source reference review

Reviewed 7 December 2026. Public reference research only. No official account, authenticated workflow, submission or administrative action was performed. Public-site behavior is not an integration contract or a substitute for departmental procurement policy.

## Method and evidence

Playwright 1.62.1 / Chromium visited the specified eight public references, recorded final URL/status/title, visible text and links, and saved screenshots under [references](../../artifacts/tender-discovery/references/index.json). The sandbox initially blocked external Chromium traffic with ERR_NETWORK_ACCESS_DENIED; the same public-read-only script succeeded under authorized network access. No login was attempted. The two official linked PDFs were read through the web PDF reader. OpenProcurement source/license/commit metadata were additionally checked with the connected GitHub read tools.

| Reference | Verified observation | Confidence boundary |
|---|---|---|
| [Tender portal](https://tender.telangana.gov.in/) | Redirects to `/login.html`, HTTP 200; public notices, corrigenda tab, registration/login/help links and signing-software notice visible | Public surface only; no restricted screens or actual submission protocol tested |
| [Information portal](https://eprocurement.telangana.gov.in/) | HTTP 200; guidelines, FAQs, downloads and supplier/signature links | Not an API catalog |
| [Downloads](https://eprocurement.telangana.gov.in/downloads.html) | HTTP 200; technical/supplier/signing guides, department forms and tutorials linked | Installers were not installed; links do not authorize system access |
| [Contractor FAQ](https://eprocurement.telangana.gov.in/contractors-faqs.html) | Describes registration, profiles/documents, submission receipts, notifications, duplicate prevention and editing before close | Published guidance, not an inspected authenticated implementation; apparent legacy statements must be confirmed before any production policy transfer |
| [Department FAQ](https://eprocurement.telangana.gov.in/departments-faqs.html) | Describes participant/EMD confidentiality before opening, opening schedules, delegation and corrigenda | Some wording is repetitive; do not infer a complete current rule engine or decryption protocol |
| [Technical guide](https://eprocurement.telangana.gov.in/downloads/technical-guidelines.pdf) | Six-page access/workstation/connectivity guide reviewed | Does not document tender APIs or business decision rules |
| [Supplier registration guide](https://eprocurement.telangana.gov.in/downloads/supplier-registration.pdf) | Seven-page guide describes certificate selection, company/contact/document entry, activation and correction after administrator remarks | Documents a registration journey; no official registration was executed |

The [supplier guide](https://eprocurement.telangana.gov.in/downloads/supplier-registration.pdf) distinguishes signing/encryption certificates and pre/post-activation stages. The lab should mirror useful concepts such as clear review status and correction reasons using **synthetic** documents and test email, without presenting its simulation as official registration or valid DSC.

The [contractor FAQ](https://eprocurement.telangana.gov.in/contractors-faqs.html) describes bid edits before closing. The WMS specification explicitly leaves revision/withdrawal unresolved. Therefore this reference does **not** authorize those features in the lab. Similarly, department references to decryption participants and concealed identity are security design questions, not evidence that existing WMS implements those controls. [Department FAQ](https://eprocurement.telangana.gov.in/departments-faqs.html).

## Comparison with WMS

| Function | Official public reference evidence | Current WMS | Design consequence |
|---|---|---|---|
| Public notices / corrigenda | Visible public tabs and notices | Staff tender listing; no separate public allowlist | New PRACTICE publication projection; no copying live notices |
| Supplier registration / activation | Guide and links | Staff-managed Contractor table | Separate external accounts, test verification and reviewed fictional profile |
| Reusable supplier documents | FAQ/guide description | BidDocument category/path metadata, no external ownership store | Private owned synthetic files and immutable submission manifest |
| Bid receipt / notification | Contractor FAQ | Staff submission reference exists | Freeze accepted version/time/hash and account ownership in a receipt |
| Financial/identity confidentiality | Department FAQ describes pre-opening restrictions | Only selected JSON fields masked; runtime probes expose other paths | Approved disclosure policy and consistent server projections; no claim of official-equivalent sealing |
| Bid revisions / corrigenda | FAQ describes support | No verified local policy/workflow | Explicit decision; disabled by default |
| Official signing / EMD | Guides and FAQ describe real procurement mechanisms | OTP/certificate identifiers and recorded amounts | Clearly simulated in lab; no real payments or legally valid signing claims |
| Machine integration | No authorized contract established from inspected pages | No official adapter | Disabled; obtain official documentation, sandbox and written scope first |

The selected strategy remains specification Option C: extend WMS, with official public references used to understand concepts. Do not clone government branding, authenticated screens by bypassing access, or undocumented backend calls.

## OpenProcurement assessment

| Candidate | Verified license / maintenance evidence | Stack and compatibility | Recommendation |
|---|---|---|---|
| [openprocurement organization](https://github.com/openprocurement) | Public organization page inspected; this alone is not a license for every repository | Procurement ecosystem, not Telangana API documentation | Reference catalog only |
| [openprocurement.api](https://github.com/openprocurement/openprocurement.api) | Apache-2.0 LICENSE.txt; default-branch head `f92849a3f6e4ccfae3258d8c51b56920faedda33`, committed 2019-02-27; repository not archived at review | Python/Pyramid/CouchDB-oriented package, legacy dependency pins; not a React/Express/PostgreSQL drop-in | Study domain/API and test ideas; do not import runtime code/dependencies |
| [robot_tests](https://github.com/openprocurement/robot_tests) | Apache-2.0 LICENSE.txt; default-branch head `4c6cf756d2b635d387c136b9e2a6e5cc795d46ea`, committed 2020-03-02; repository not archived at review | Robot Framework/Selenium test stack; setup constrains Selenium below 3 | Re-express relevant scenarios in the already installed Playwright stack |

Source checks: [API license](https://github.com/openprocurement/openprocurement.api/blob/master/LICENSE.txt), [API setup](https://github.com/openprocurement/openprocurement.api/blob/master/setup.py), [dependency pins](https://github.com/openprocurement/openprocurement.api/blob/master/versions.cfg), [API commit](https://github.com/openprocurement/openprocurement.api/commit/f92849a3f6e4ccfae3258d8c51b56920faedda33), [robot license](https://github.com/openprocurement/robot_tests/blob/master/LICENSE.txt), [robot setup](https://github.com/openprocurement/robot_tests/blob/master/setup.py), [robot commit](https://github.com/openprocurement/robot_tests/commit/4c6cf756d2b635d387c136b9e2a6e5cc795d46ea). Normalized observations are saved in [openprocurement-review.json](../../artifacts/tender-discovery/references/openprocurement-review.json).

Repository `pushed_at` is not evidence that the default branch or a pinned dependency stack is recently maintained. In particular the API repository metadata reports a recent push, but the inspected default-branch head is from 2019. Do not label it actively maintained on that basis. Availability of source is not a compatibility, security or procurement-policy guarantee.

No reference code was copied into WMS and no Python/Robot/CouchDB dependency was installed. Any later reuse needs a file-specific license/dependency/security review, attribution/NOTICE handling where applicable and tests against the approved WMS rules. The current preferred approach is original implementation of only approved behavior using the existing stack.

## Unverified official capabilities

No claim is made about available publication APIs, account APIs, bid APIs, result callbacks, polling endpoints, callback signatures, rate limits, sandbox credentials, permitted automation or data-sharing rights. Their absence from this research does not prove that private authorized integrations do not exist. The future phase requires the official owner to supply the authorized contract and permitted operations. No endpoint names or request schemas for that platform are invented here.
