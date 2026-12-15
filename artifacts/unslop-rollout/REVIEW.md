# HMWSSB application-wide Unslop refinement

Implemented on `ui/hmwssb-premium-pilot`, using the existing local working tree. No commits or pushes. Unslop guidance by [Damir Sokolovsky](https://github.com/heydamir/unslop) (CC BY 4.0), with local UI UX Pro Max accessibility and responsive guidance.

## Result

The shared authenticated workspace now uses the approved navy masthead, restrained blue accents, neutral surfaces, consistent controls, readable tables and semantic status colours in light and dark modes. All 16 dashboards share compact actions and KPI ledgers. The 15 remaining dashboards now use connected, responsive pipelines that distinguish the user's role from occupied stages. The existing Manager pilot is retained. Estimate editing uses the approved estimate form styling; locked-record notices remain visible and readable. Login now follows the same official identity. Search inputs gained accessible names.

Issued estimate documents, print media and LOA documents are excluded from the working-page styling. Backend, database and client business utilities match the pre-rollout hashes. The pre-existing modification to `client/src/index.css` is preserved byte-for-byte (SHA256 `acdf8b4c3712dd195a623c5e4c7b7ce598211c97a392313a70d8df7bf7a18c05`).

## Changed source files in this rollout

- `client/src/styles/enterprise.css` (new): shared screen-only theme, navigation, dashboards, pipelines, controls, tables and login styling.
- `client/src/styles/estimate-form.css`: theme-aware locked-record notice.
- `client/src/components/Layout.jsx`: working-page theme scopes, print/document exclusions, shared skip link.
- `client/src/components/dashboard/EstimatePipeline.jsx`: connected semantic list; original stage sequence, counts, routes and role predicates retained.
- `client/src/components/ui/data-table.jsx`: accessible search name.
- `client/src/main.jsx`: stylesheet import.
- `client/src/pages/Dashboard.jsx`: role-specific workspace heading.
- `client/src/pages/Login.jsx`: official masthead and restrained sign-in presentation.
- `client/src/pages/EstimateForm.jsx`: create/edit/read-only heading and notice style hook.
- `client/src/pages/EstimateList.jsx`: accessible search name.
- `client/src/pages/DeletedEstimates.jsx`: accessible search name.
- `client/src/pages/AdminItems.jsx`: accessible search name.
- `client/src/pages/AuditLogs.jsx`: accessible filter name.

Earlier pilot files and unrelated user changes remain in the working tree. The list above is measured against the baseline hashes captured immediately before this rollout, rather than against Git HEAD.

## Evidence

Open [comparison.html](comparison.html) for 44 before/after desktop comparisons and dark/mobile links. The before folder contains 60 application screenshots plus login. The final after audit contains 176 application screenshots at 1440×1000 and 375×812, covering light and dark modes across 44 role/route combinations. Additional pipeline captures show stages below the mobile fold.

| Validation | Passed | Failed |
| --- | ---: | ---: |
| Existing dashboard integrity tests, all roles | 16 | 0 |
| Estimate form, totals, validation and preview checks | 13 | 0 |
| Login, module interactions, print isolation and exports | 12 | 0 |
| Manager links, stages, navigation/favourites/pinning/search | 3 | 0 |
| Keyboard focus on three representative shared pipelines | 3 | 0 |

Frontend production build passed (exit 0). Vite reported a non-blocking plugin-timing warning. `git diff --check` passed.

All 44 audited desktop link inventories and visible button-name inventories match the baseline. No document/main horizontal overflow was detected in 176 views. No JavaScript runtime errors were recorded. The sampled solid-background text scan measured 21,214 elements with no failing samples; this is not a full WCAG certification and excludes disabled text, gradients, SVGs, placeholders and ancestor-opacity effects.

The estimate preview document and civil print media produced identical computed-style fingerprints with the new enterprise stylesheet enabled and disabled. The existing PDF and Excel export endpoints returned HTTP 200 with valid file signatures. No approval, signing, financial write or permission update was submitted during these checks.

## Remaining issues and verification limits

- The independent console audit of 44 role/route combinations recorded ten HTTP resource-error entries, including development StrictMode duplicates. Tender 2139 is already Awarded: its existing bid-opening GET returns 409. LOA GETs for 2138 and 2139 return 404 because no Letter of Award has been generated. These data/workflow conditions were not changed. Exact responses are in `existing-api-errors.json`.
- Billing has no records in this local dataset; populated Bill Details was not verified. The empty billing view was audited. Populated LOA document/print layouts could not be verified for the same fixture limitation.
- Live OTP verification, digital signing, approve/revert transitions, tender publishing/awarding and financial writes were not exercised. Their logic was not modified.
- Tender 2139's edit form correctly remains locked because the tender is Awarded. New-draft controls were rendered; persistence was not tested.
- Director Audit Logs 403/backend access policies remain untouched.
- The earlier workflow-progress suite depends on missing estimate fixtures 2429/2430/2748. It is not claimed passing here.
- Workflow Approved=2 and operational Approved=0 remain unchanged: the workflow groups downstream statuses; the operational KPI uses exact approval statuses. No calculation or status mapping was altered.

Machine-readable results: [summary.json](summary.json), [dashboard-tests.json](dashboard-tests.json), [form-checks.json](form-checks.json), [module-checks.json](module-checks.json), [navigation-checks.json](navigation-checks.json), [pipeline-focus.json](pipeline-focus.json), [console-checks.json](console-checks.json).
