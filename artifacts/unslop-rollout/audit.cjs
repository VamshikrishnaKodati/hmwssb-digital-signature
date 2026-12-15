const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const phase = process.argv[2] || 'before';
const contrast = phase === 'after' ? require('./contrast-helper.cjs') : null;
const output = path.join(__dirname, phase);
fs.mkdirSync(output, { recursive: true });
const roles = {
  manager: ['/dashboard', '/estimates', '/estimates/new', '/estimates/3406', '/estimates/3406/edit', '/estimates/3406/abstract', '/estimates/3406/preview', '/deleted-estimates', '/notifications', '/reports'],
  dgm: ['/dashboard', '/approvals'], gm: ['/dashboard'], cgm: ['/dashboard'], dop: ['/dashboard'], ed: ['/dashboard'], md: ['/dashboard'],
  soradmin: ['/dashboard', '/items', '/roles', '/users', '/users/1'],
  director_admin: ['/dashboard', '/agencies', '/tenders/2139', '/loa/2138'],
  finance_clerk: ['/dashboard', '/finance'], finance_manager: ['/dashboard'], finance_head: ['/dashboard'],
  tender_officer: ['/dashboard', '/tenders', '/tenders/new', '/tenders/2139/edit', '/tenders/2139/preview', '/tenders/2139'],
  site_engineer: ['/dashboard', '/progress', '/measurements'], billing_officer: ['/dashboard', '/billing'],
  admin_officer: ['/dashboard', '/audit-logs', '/users'],
};
const report = { phase, screens: [], errors: [], responses: [], blockedMutations: [] };
const save = () => fs.writeFileSync(path.join(__dirname, phase + '.json'), JSON.stringify(report, null, 2));
(async () => {
  const browser = await chromium.launch();
  try {
    for (const [username, urls] of Object.entries(roles)) {
      const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
      page.on('pageerror', e => report.errors.push({ user: username, url: page.url(), message: e.message }));
      page.on('response', r => { if (r.url().includes('/api/') && r.status() >= 400) report.responses.push({ user: username, url: r.url(), status: r.status() }); });
      await page.route('**/api/**', route => {
        if (!['GET', 'HEAD', 'OPTIONS'].includes(route.request().method()) && !route.request().url().endsWith('/auth/login')) { report.blockedMutations.push(route.request().url()); return route.abort(); }
        return route.continue();
      });
      await page.goto('http://localhost:5173/login');
      if (username === 'manager') {
        await page.screenshot({ path: path.join(output, 'login-light-desktop.png') });
        if (phase === 'after') {
          await page.setViewportSize({ width: 375, height: 812 });
          await page.screenshot({ path: path.join(output, 'login-light-mobile.png') });
          await page.setViewportSize({ width: 1440, height: 1000 });
        }
      }
      await page.locator('[name=username]').fill(username);
      await page.locator('[name=password]').fill('password123');
      await page.locator('[type=submit]').click(); await page.waitForURL('**/dashboard');
      await page.locator('[data-testid="dashboard-shell"]').waitFor();
      await page.waitForTimeout(3500);
      for (const url of urls) {
        await page.setViewportSize({ width: 1440, height: 1000 });
        await page.goto('http://localhost:5173' + url, { waitUntil: 'networkidle', timeout: 25000 });
        await page.waitForTimeout(250);
        const name = username + url.replaceAll('/', '-');
        const data = await page.evaluate(() => ({
          url: location.pathname,
          heading: [...document.querySelectorAll('h1,h2')].map(e => e.textContent.trim()).slice(0, 8),
          text: document.body.innerText.slice(0, 1200),
          links: [...document.querySelectorAll('main a')].map(e => e.getAttribute('href')).sort(),
          buttons: [...document.querySelectorAll('main button')].filter(e => e.getClientRects().length).map(e => e.getAttribute('aria-label') || e.textContent.trim() || e.title).sort(),
        }));
        for (const dark of [false, true]) {
          if (dark && phase === 'before' && url !== '/dashboard') continue;
          const current = await page.locator('html').evaluate(el => el.classList.contains('dark'));
          if (current !== dark) await page.getByRole('button', { name: dark ? 'Switch to dark mode' : 'Switch to light mode' }).click();
          for (const mobile of phase === 'after' ? [false, true] : [false]) {
            await page.setViewportSize(mobile ? { width: 375, height: 812 } : { width: 1440, height: 1000 });
            await page.mouse.move(0, 0);
            await page.locator('main').evaluate(el => el.scrollTo(0, 0));
            await page.waitForTimeout(250);
            const id = `${name}-${dark ? 'dark' : 'light'}-${mobile ? 'mobile' : 'desktop'}`;
            const widths = await page.evaluate(() => ({ viewport: innerWidth, document: document.documentElement.scrollWidth, main: [document.querySelector('main').clientWidth, document.querySelector('main').scrollWidth] }));
            await page.screenshot({ path: path.join(output, id + '.png') });
            const colourCheck = contrast ? await contrast(page) : null;
            report.screens.push({ id, user: username, route: url, dark, mobile, widths, contrast: colourCheck, ...data });
            save();
          }
        }
        console.log(phase, username, url);
      }
      await page.close();
    }
  } finally { await browser.close(); save(); }
  console.log('DONE', report.screens.length, 'screens', report.errors.length, 'runtime errors');
})().catch(error => { report.fatal = error.stack; save(); console.error(error.stack); process.exitCode = 1; });
