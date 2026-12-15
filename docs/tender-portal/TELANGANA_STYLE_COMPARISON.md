# Telangana government portal style comparison

Reviewed 8 December 2026. This is a design comparison, not a claim of official affiliation or procurement compliance. No application code or business rules changed for this review.

## Reference evidence

- [Official tender application](https://tender.telangana.gov.in/login.html): language/accessibility utilities, institutional masthead, blue navigation, live tender/corrigendum sections, registration and help links.
- [Official information portal](https://eprocurement.telangana.gov.in/): white institutional masthead, blue navigation, bordered content panels, supplier services, guidelines and downloads.
- Both public pages were re-read through the web reader on 8 December. Official visual observations use the repository's earlier public captures; a new Playwright capture was blocked by network policy. These screenshots are reference evidence, not a guarantee of the exact current rendering.
- Current local portal was captured through Playwright on 8 December at 1440 x 1000. No official authentication was attempted.

## Comparison

| Area | Telangana reference | Current WMS portal | Recommended WMS direction |
| --- | --- | --- | --- |
| Identity | Large white masthead, government identity, portal title | Compact navy header with text identity | White WMS institutional masthead with existing approved HMWSSB assets; keep the product identity distinct |
| Navigation | Separate full-width blue service bar | Three links inside the header | Separate blue bar for working tender, contractor and staff destinations; do not add inactive menu items |
| Utilities | Skip link, accessibility controls; tender portal language selector | Skip link; no language selector or text-size controls | Preserve skip link and visible focus; add language switching only with complete translated content |
| Tender presentation | Dense bordered notice rows with conspicuous closing date, tender ID and reference | Spacious cards with reference, title, category, deadline and status | Compact notice rows with consistent reference and deadline columns; stack on mobile |
| Contractor access | Registration and account/help links in a service column | Registration button above the list; workspace link in the header | Prominent registration/sign-in service panel with existing working routes |
| Information hierarchy | Notice content and separate service panels | One broad content column | Main notices plus a narrow service column on desktop, single column on mobile |
| Colour | White surfaces, strong blue navigation and headings, green identity accents | Navy header, muted teal links, pale neutral background | Use blue for institutional navigation, navy for text and restrained teal for WMS actions; status colour retains semantic meaning |
| Density and type | Compact, information-heavy panels and smaller text | More space around headings, search and cards | Reduce outer gaps and card padding; retain readable 16px body text and 44px action targets |
| Footer | Institutional ownership, policy and help links | Product name and IST | Accurate WMS ownership/environment text; add policy/help links only when real content exists |
| Signing and payments | Public portal describes emSigner/DSC and EMD services | Separate demonstration channel with no official submissions or payments | Do not reproduce signing/payment controls or official capability claims without a verified integration |

The official tender page uses notice rows/cards rather than requiring a spreadsheet-like tender table. A compact responsive notice list is the closer starting point. Corrigendum tabs, counts and district maps require supporting records and APIs; they must not be decorative placeholders.

## Visual audit and proposed direction

The current portal already avoids gradients, glows, decorative charts and emoji labels. The main mismatch is institutional hierarchy and density, rather than excessive effects. The large gap above the page heading and tall notice cards make it feel like a general product portal.

- **Product:** WMS tender discovery and contractor services, connected to existing staff workflows.
- **Character:** Institutional, precise, service-oriented.
- **World:** Waterworks administration and public notice registers, using white surfaces, ink text and blue navigation.
- **Moments:** Tender reference and closing deadline carry the emphasis; service links form a consistent secondary panel.
- **Signature:** A consistently aligned tender reference and IST deadline on every notice.

Suggested dimensions for the next visual pass: 24px page inset, 24px section gap, 16px panel padding, 4px panel radius, 44px minimum actionable controls, 16px body text with 1.5 line height. Use a responsive main/service split, collapsing to one column without page-level horizontal scrolling.

Keep the single discreet non-binding environment notice. Do not copy state emblems, political portraits, bank logos, official support numbers or official affiliation text into WMS. Preserve sealed bids, record scope, protected downloads, historical document identities and the approved contract sequence.

## Screenshots

- [Official tender reference](../../artifacts/tender-discovery/references/telangana-tender.png) — captured with an initial public signing notice open; it obscures part of the page.
- [Official information portal reference](../../artifacts/tender-discovery/references/telangana-home.png).
- [Current local WMS portal](../../artifacts/tender-discovery/references/wms-current.png).

Open-source references in the engineering specification inform API/workflow and testing design, not Telangana branding: [OpenProcurement API](https://github.com/openprocurement/openprocurement.api), [OpenProcurement robot tests](https://github.com/openprocurement/robot_tests).

Review used UI UX Pro Max and Unslop guidance. Unslop by Damir Sokolovsky, [heydamir.design/unslop](https://heydamir.design/unslop), CC BY 4.0. This document proposes a direction; no visual implementation or new workflow regression run was part of this comparison.
