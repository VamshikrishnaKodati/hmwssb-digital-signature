const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const root = path.resolve(__dirname, '../..');
const read = name => JSON.parse(fs.readFileSync(path.join(__dirname, name)));
const before = read('before.json'), after = read('after.json');
const hashes = read('baseline-hashes.json');
const changed = [], missing = [];
for (const [file, hash] of Object.entries(hashes)) {
  if (!fs.existsSync(path.join(root, file))) { missing.push(file); continue; }
  if (crypto.createHash('sha256').update(fs.readFileSync(path.join(root, file))).digest('hex') !== hash) changed.push(file);
}
const inventory = before.screens.filter(s => !s.dark && !s.mobile).map(b => {
  const a = after.screens.find(a => a.user === b.user && a.route === b.route && !a.dark && !a.mobile);
  return { user: b.user, route: b.route, linksUnchanged: !!a && JSON.stringify(a.links) === JSON.stringify(b.links), buttonsUnchanged: !!a && JSON.stringify(a.buttons) === JSON.stringify(b.buttons) };
});
const tests = read('dashboard-tests.json'), form = read('form-checks.json'), modules = read('module-checks.json'), navigation = read('navigation-checks.json');
const failed = checks => checks.filter(c => c.status === 'failed').length;
const summary = {
  branch: 'ui/hmwssb-premium-pilot',
  scope: 'Frontend presentation across all role dashboards and application working pages; issued documents/print excluded.',
  currentRolloutChangedFiles: changed,
  currentRolloutNewSourceFiles: ['client/src/styles/enterprise.css'],
  missingFiles: missing,
  serverDatabaseUnchanged: !changed.some(f => /^(server|db)\//.test(f)),
  clientBusinessUtilitiesUnchanged: !changed.some(f => f.startsWith('client/src/utils/')),
  userIndexCssUnchanged: !changed.includes('client/src/index.css'),
  beforeScreens: before.screens.length,
  afterScreens: after.screens.length,
  dashboardRoles: new Set(after.screens.filter(s => s.route === '/dashboard').map(s => s.user)).size,
  auditedRoleRoutePairs: inventory.length,
  browserRuntimeErrors: after.errors,
  consoleAudit: fs.existsSync(path.join(__dirname, 'console-checks.json')) ? read('console-checks.json') : null,
  keyboardPipelineFocus: read('pipeline-focus.json'),
  visualAuditApiResponses: after.responses,
  independentlyConfirmedExistingApiErrors: read('existing-api-errors.json'),
  blockedBusinessMutations: after.blockedMutations,
  responsiveOverflowFailures: after.screens.filter(s => s.widths.document > s.widths.viewport + 1 || s.widths.main[1] > s.widths.main[0] + 1).map(s => s.id),
  sampledTextContrast: { measured: after.screens.reduce((n, s) => n + s.contrast.measured, 0), failingScreens: after.screens.filter(s => s.contrast.failures.length).map(s => ({ id: s.id, failures: s.contrast.failures })), limits: 'Direct text on solid composed backgrounds; excludes disabled text, gradients, SVGs, placeholders, ancestor-opacity effects. Not a full WCAG/axe certification.' },
  actionInventory: inventory,
  tests: { dashboard: { passed: tests.stats.expected, failed: tests.stats.unexpected }, form: { passed: form.results.length - failed(form.results), failed: failed(form.results) }, modules: { passed: modules.checks.length - failed(modules.checks), failed: failed(modules.checks) }, navigation: { passed: navigation.length - failed(navigation), failed: failed(navigation) } },
  exportEvidence: { pdf: modules.pdfExport, excel: modules.excelExport },
  limitations: [
    'Live approve/revert/OTP/signature transitions and business writes were not exercised.',
    'Billing list has no records; populated Bill Details not verified.',
    'Audited /loa/2138 has no generated Letter of Award; populated LOA document and print not verified.',
    'Tender 2139 is Awarded, so its edit screen is correctly locked. Draft creation controls were rendered; persistence not tested.',
    'Director Audit Logs 403 and backend policies were not changed.',
    'Console audit recorded ten HTTP resource-error entries across tender detail and LOA views (including StrictMode duplicates): existing bid-opening GET 409 for Awarded tender 2139 and missing LOA GET 404 for 2138/2139. These were not changed.',
    'Existing workflow-progress suite uses missing 2429/2430/2748 records (404 in earlier evidence); not claimed passing.',
  ],
  skillAttribution: 'Unslop by Damir Sokolovsky, https://github.com/heydamir/unslop (CC BY 4.0); UI UX Pro Max local skill.',
};
fs.writeFileSync(path.join(__dirname, 'summary.json'), JSON.stringify(summary, null, 2));
const escape = text => String(text).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');
const rows = before.screens.filter(s => !s.dark).map(b => {
  const a = after.screens.find(a => a.user === b.user && a.route === b.route && a.dark === b.dark && !a.mobile);
  const dark = after.screens.find(a => a.user === b.user && a.route === b.route && a.dark && !a.mobile);
  const mobile = after.screens.find(a => a.user === b.user && a.route === b.route && !a.dark && a.mobile);
  return `<details><summary>${escape(b.user)} · ${escape(b.route)}</summary><div class="pair"><figure><figcaption>Before · 1440×1000</figcaption><a href="before/${b.id}.png"><img loading="lazy" src="before/${b.id}.png"></a></figure><figure><figcaption>After · 1440×1000</figcaption><a href="after/${a?.id}.png"><img loading="lazy" src="after/${a?.id}.png"></a></figure></div><p><a href="after/${dark?.id}.png">Dark desktop</a> · <a href="after/${mobile?.id}.png">Light mobile 375×812</a> · <a href="after/${mobile?.id.replace('-light-', '-dark-')}.png">Dark mobile 375×812</a></p></details>`;
});
fs.writeFileSync(path.join(__dirname, 'comparison.html'), `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>HMWSSB · Unslop rollout review</title><style>body{margin:0;background:#f6f8fb;color:#17243a;font:16px/1.5 system-ui}header{padding:32px;background:#122b49;color:white}main{padding:24px;max-width:1500px;margin:auto}details{background:white;border-bottom:1px solid #d5dde7;padding:16px}summary{cursor:pointer;font-weight:600}.pair{display:grid;grid-template-columns:1fr 1fr;gap:16px}figure{margin:16px 0}img{width:100%;height:auto}figcaption{margin-bottom:8px}a{color:#1d4ed8}@media(max-width:700px){.pair{grid-template-columns:1fr}}</style><header><h1>HMWSSB application-wide refinement</h1><p>All 16 role dashboards · Light and dark themes · Responsive working pages</p></header><main><p>Before images capture the local working tree immediately before this rollout, including the previously approved pilots. After images are live Playwright captures at 1440×1000 and 375×812.</p><p><a href="summary.json">Validation summary and limitations</a> · <a href="module-checks.json">Functional checks</a> · <a href="before/login-light-desktop.png">Login before</a> · <a href="login-light-1440.png">Login after</a> · <a href="login-dark-375.png">Dark mobile login</a></p>${rows.join('')}<p>Guidance: <a href="https://github.com/heydamir/unslop">Unslop by Damir Sokolovsky</a> (CC BY 4.0) and UI UX Pro Max.</p></main></html>`);
console.log(JSON.stringify({ changed, screens: after.screens.length, roles: summary.dashboardRoles, linksChanged: inventory.filter(i => !i.linksUnchanged), buttonsChanged: inventory.filter(i => !i.buttonsUnchanged), overflow: summary.responsiveOverflowFailures, contrastFailures: summary.sampledTextContrast.failingScreens, tests: summary.tests, indexCssPreserved: summary.userIndexCssUnchanged }, null, 2));
