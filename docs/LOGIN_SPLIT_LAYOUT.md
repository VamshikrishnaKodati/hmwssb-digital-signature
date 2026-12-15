# Illustrated employee sign-in

Implemented 8 December 2026 using the user-supplied headquarters illustration. The image is displayed in a separate branding section, alongside the existing HMWSSB logo and Works Management System title.

- Desktop: 60:40 branding/form split above 900px.
- Tablet/mobile: compact branding and illustration followed by the login form; no automatic mobile keyboard activation or page overflow.
- Palette: official blue `#14558C`, orange `#F45B24`, teal `#0D9488`, ice blue `#F0F7F9` and white. Orange and teal accents are used sparingly; darker teal text retains contrast.
- The sign-in surface stays white even if an earlier staff session saved a dark theme.
- Existing username/password sign-in, password visibility and DEV-only account helpers are retained. EmployeeCode is not accepted as a login identifier by the current API, so the field remains labelled Username.
- Forgot password expands real administrator-assisted recovery guidance. There is no self-service recovery endpoint and no login OTP step; neither was fabricated. Existing workflow OTP verification is unchanged.

Asset: `client/src/assets/login/hmwssb-headquarters.png`, copied unchanged from the supplied local file. SHA-256: `b84fa4245d043e5c2900243207fa23b125fc46cac9f690698c5d8f6e15c75117`.

The UI test reproduced an existing error-feedback bug: the shared HTTP interceptor redirected on a rejected `/auth/login` request, erasing the form error. Sign-in failures now stay on the form. Other protected-session 401 responses still clear the stored session and redirect; both paths were tested against real isolated APIs.

Field errors now have IDs matching their inputs' `aria-describedby` attributes. Required fields, password visibility controls, keyboard focus, skip navigation and recovery guidance were verified.

Verification: production build passed; three Playwright tests passed without response mocks, covering five viewport widths, exact desktop proportions, loaded artwork, mobile stacking, validation, show/hide password, recovery guidance, invalid credentials, successful staff login and expired protected-session redirection. Tests used a disposable database, which was removed afterward. A live browser check also verified white inputs and the exact official-blue button under a saved dark theme.

Evidence: [browser results](../artifacts/procurement-lab/login-browser-results.json), [desktop preview](../artifacts/login-split/desktop.png), [mobile preview](../artifacts/login-split/mobile.png), [live review](../artifacts/login-split/live-review.json).

UI UX Pro Max and Ponytail informed accessibility and minimal changes. Unslop by Damir Sokolovsky ([source](https://heydamir.design/unslop), CC BY 4.0) informed the restrained layout, with the supplied artwork as the primary visual.
