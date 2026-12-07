const fs = require('node:fs'), crypto = require('node:crypto'), path = require('node:path');
const read = name => JSON.parse(fs.readFileSync(path.join(__dirname, name)));
const root = path.resolve(__dirname, '../..');
const baseline = read('baseline-hashes.json');
const changed = Object.entries(baseline).filter(([p, h]) => crypto.createHash('sha256').update(fs.readFileSync(path.join(root, p))).digest('hex') !== h).map(([p]) => p);
const checks = read('checks.json'), auth = read('auth-tests.json');
const summary = {
  scope: 'Login page only; Option A artwork-backed white panel.',
  changedFiles: [...changed, 'client/src/styles/login-option-a.css (new)'],
  artworkUnchanged: !changed.includes('client/public/image.png'),
  artworkSha256: baseline['client/public/image.png'],
  dashboardAndOtherPagesUnchanged: changed.every(p => ['client/src/pages/Login.jsx', 'client/src/components/login/DemoAccounts.jsx', 'client/src/components/login/PasswordField.jsx'].includes(p)),
  existingUserIndexCssUnchanged: !changed.includes('client/src/index.css'),
  authentication: { passed: auth.stats.expected, failed: auth.stats.unexpected, skipped: auth.stats.skipped },
  presentationAndInteraction: { passed: checks.checks.filter(c => c.status === 'passed').length, failed: checks.checks.filter(c => c.status === 'failed').length },
  consoleErrorsAndWarnings: read('console-check.json'),
  runtimeErrors: checks.runtimeErrors,
  expectedMockResponse: 'The pending-authentication check intercepts one login request and returns a simulated 422 to exercise the existing error path. It does not reach the backend.',
  build: 'npm run build passed, exit 0. Non-blocking Vite plugin-timing warning.',
  layouts: ['1440×1000', '1366×768', '768×1024', '375×812', '320×740'],
  themes: 'White panel and original artwork retained in both light mode and a persisted dark preference, as requested.',
  demo: 'Collapsed by default in development; verified absent in actual production build desktop/mobile.',
  limitations: ['Sampled text contrast is not a full accessibility certification.', 'Artwork text is part of the unchanged image and scales with the image; meaningful alternative text supplies the board identity to assistive technology.', 'No deployments, commits, signing or workflow transitions were performed.'],
  skillAttribution: 'Unslop by Damir Sokolovsky (CC BY 4.0), https://github.com/heydamir/unslop; local UI UX Pro Max accessibility and form guidance.',
};
fs.writeFileSync(path.join(__dirname, 'summary.json'), JSON.stringify(summary, null, 2));
const comparisons = ['light', 'dark'].flatMap(theme => [1440, 375].map(width => `<section><h2>${theme === 'dark' ? 'Persisted dark preference' : 'Light'} · ${width}×${width === 375 ? 812 : 1000}</h2><div class="pair"><figure><figcaption>Before</figcaption><a href="before-${theme}-${width}.png"><img src="before-${theme}-${width}.png" loading="lazy" alt="Before ${theme} ${width}px"></a></figure><figure><figcaption>Option A</figcaption><a href="after-${theme}-${width}.png"><img src="after-${theme}-${width}.png" loading="lazy" alt="Option A ${theme} ${width}px"></a></figure></div></section>`)).join('');
fs.writeFileSync(path.join(__dirname, 'comparison.html'), `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>HMWSSB login · Option A review</title><style>body{margin:0;background:#f5f8fb;color:#081d32;font:15px/1.5 system-ui}header{padding:24px 32px;background:#081d32;color:white}main{max-width:1500px;padding:24px;margin:auto}h1{margin:0;font-size:26px;font-weight:600}h2{font-size:18px}.pair{display:grid;grid-template-columns:1fr 1fr;gap:24px}figure{margin:0}img{width:100%;height:auto;border:1px solid #d7e1e9}a{color:#123d5d}figcaption{margin:8px 0}section{margin:32px 0}@media(max-width:700px){.pair{grid-template-columns:1fr}}</style><header><h1>HMWSSB sign-in · Option A</h1><p>Unchanged original artwork · Navy #081D32 · Muted blue #123D5D · White panel</p></header><main><p><a href="summary.json">Validation summary</a> · <a href="production-desktop.png">Production desktop</a> · <a href="production-mobile.png">Production mobile</a> · <a href="validation-mobile.png">Required-field validation</a></p><p>Production excludes demo accounts. Development shows the collapsed disclosure; expanding it retains existing account selection.</p>${comparisons}<p>Guidance: <a href="https://github.com/heydamir/unslop">Unslop by Damir Sokolovsky</a> (CC BY 4.0) and UI UX Pro Max. Dashboards and other pages were not changed.</p></main></html>`);
console.log(JSON.stringify(summary, null, 2));
