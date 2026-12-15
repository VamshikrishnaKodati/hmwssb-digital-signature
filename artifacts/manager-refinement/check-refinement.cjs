// Read-only UI pilot checks. No estimate, approval, OTP, or payment mutations.
const { chromium, expect } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const dir = __dirname;
const results = { checks: [], screenshots: [], pageErrors: [], serverErrors: [], contrast: [] };
const save = () => fs.writeFileSync(path.join(dir, 'pilot-checks.json'), JSON.stringify(results, null, 2));
async function check(name, fn) {
  try { await fn(); results.checks.push({ name, status: 'passed' }); console.log('PASS', name); }
  catch (error) { results.checks.push({ name, status: 'failed', error: error.message }); console.log('FAIL', name, error.message.slice(0, 180)); }
  save();
}
async function login(page, username = 'manager') {
  await page.goto('http://localhost:5173/login');
  await page.locator('[name=username]').fill(username);
  await page.locator('[name=password]').fill('password123');
  await page.locator('[type=submit]').click();
  await page.waitForURL('**/dashboard');
  await page.locator('[data-testid="dashboard-shell"]').waitFor();
}
async function api(page, route) {
  return page.evaluate(async route => {
    const response = await fetch('/api' + route, { headers: { Authorization: 'Bearer ' + localStorage.getItem('token') } });
    const json = await response.json();
    return { status: response.status, data: json.data, error: json.error };
  }, route);
}
async function theme(page, dark) {
  const current = await page.locator('html').evaluate(el => el.classList.contains('dark'));
  if (current !== dark) await page.getByRole('button', { name: dark ? 'Switch to dark mode' : 'Switch to light mode' }).click();
}
async function overflow(page) {
  return page.evaluate(() => {
    const main = document.querySelector('main');
    const root = document.querySelector('.pilot-page');
    return { viewport: innerWidth, document: document.documentElement.scrollWidth, main: [main.clientWidth, main.scrollWidth], page: [root.clientWidth, root.scrollWidth] };
  });
}
// Measure rendered direct text against composed solid backgrounds. This is a
// focused contrast check, not an axe/WCAG conformance certification.
async function contrast(page) {
  return page.evaluate(() => {
    const rgba = value => { const a = value.match(/[\d.]+/g)?.map(Number); return a?.length >= 3 ? [...a.slice(0, 3), a[3] ?? 1] : [0, 0, 0, 0]; };
    const lum = a => { const t = a.slice(0, 3).map(v => v / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return t[0] * .2126 + t[1] * .7152 + t[2] * .0722; };
    const failures = []; let measured = 0;
    for (const el of document.querySelectorAll('.pilot-shell p, .pilot-shell span, .pilot-shell a, .pilot-shell button, .pilot-shell h1, .pilot-shell h2, .pilot-shell h3, .pilot-shell strong, .pilot-shell small, .pilot-shell td, .pilot-shell th')) {
      if (![...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) || !el.getClientRects().length || el.closest('[disabled]')) continue;
      const style = getComputedStyle(el);
      if (style.visibility === 'hidden' || +style.opacity < .6) continue;
      const stack = []; let gradient = false;
      for (let a = el; a; a = a.parentElement) { const s = getComputedStyle(a); stack.push(rgba(s.backgroundColor)); if (s.backgroundImage !== 'none') gradient = true; }
      if (gradient) continue;
      let bg = [255, 255, 255];
      for (const colour of stack.reverse()) bg = bg.map((v, i) => colour[i] * colour[3] + v * (1 - colour[3]));
      const foreground = rgba(style.color);
      const fg = bg.map((v, i) => foreground[i] * foreground[3] + v * (1 - foreground[3]));
      const ratio = (Math.max(lum(fg), lum(bg)) + .05) / (Math.min(lum(fg), lum(bg)) + .05);
      const threshold = parseFloat(style.fontSize) >= 24 ? 3 : 4.5;
      measured++;
      if (ratio + .01 < threshold) failures.push({ text: el.textContent.trim().slice(0, 80), ratio: +ratio.toFixed(2), size: style.fontSize });
    }
    return { measured, failures };
  });
}
async function fingerprint(page) {
  return page.evaluate(() => [...document.querySelectorAll('.app-header, .app-breadcrumb, .app-main, [data-testid="dashboard-shell"], [data-testid="dashboard-metric-card"], h2, p, a')].map(el => {
    const s = getComputedStyle(el);
    return [s.color, s.backgroundColor, s.backgroundImage, s.borderColor, s.fontSize, s.padding, s.display];
  }));
}
(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    page.on('pageerror', e => results.pageErrors.push(e.message));
    page.on('response', r => { if (r.status() >= 500) results.serverErrors.push({ url: r.url(), status: r.status() }); });
    // Prevent accidental business mutations throughout this audit.
    await page.route('**/api/**', route => {
      if (!['GET', 'HEAD', 'OPTIONS'].includes(route.request().method()) && !route.request().url().endsWith('/auth/login')) return route.abort('blockedbyclient');
      return route.continue();
    });
    await login(page);
    const initial = await api(page, '/estimates/3406');
    assert.equal(initial.status, 200);
    await check('Manager: 3 quick actions, 6 KPI links, 8 workflow stages', async () => {
      await expect(page.locator('.quick-action-card')).toHaveCount(3);
      await expect(page.locator('[data-testid="dashboard-metric-card"]')).toHaveCount(6);
      await expect(page.locator('.workflow-stage-card')).toHaveCount(8);
      assert.equal(await page.getByRole('link', { name: 'Prepare Estimate', exact: true }).getAttribute('href'), '/estimates/new');
      assert.match(await page.getByRole('link', { name: 'My Drafts', exact: true }).getAttribute('href'), /status=Draft/);
    });
    await check('Manager: KPI matches live API and draft drilldown works', async () => {
      const stats = await api(page, '/dashboard/stats');
      await expect(page.locator('[data-testid="dashboard-metric-card"]').first()).toContainText(String(stats.data.managerDashboard.operationalMetrics.totalWorks));
      await page.getByRole('link', { name: 'My Drafts', exact: true }).click();
      await expect(page).toHaveURL(/\/estimates\?status=Draft&assignedTo=me/);
      await expect(page.locator('.pilot-shell')).toHaveCount(0);
      await page.goto('http://localhost:5173/dashboard');
    });
    await check('Skip link moves keyboard focus to main content', async () => {
      await page.getByRole('link', { name: 'Skip to content' }).focus();
      await page.keyboard.press('Enter');
      assert.equal(await page.evaluate(() => document.activeElement.id), 'app-main');
    });
    await check('Estimate: live amount, officer, signature and actions retained', async () => {
      await page.goto('http://localhost:5173/estimates/3406', { waitUntil: 'networkidle' });
      await expect(page.locator('h1')).toHaveText(initial.data.EstimateNo);
      await expect(page.locator('.pilot-record-total')).toContainText(Number(initial.data.Abstract.GrandTotal).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
      await expect(page.locator('.pilot-record-summary')).toContainText(initial.data.CurrentOwnerName);
      await expect(page.locator('.pilot-signature-record')).toContainText(initial.data.CertificateID);
      await expect(page.locator('[data-testid="action-panel"]')).toBeVisible();
      await expect(page.locator('[data-testid^="phase-active-"]')).toHaveCount(1);
      await expect(page.locator('[data-testid="phase-active-0"]')).toBeVisible();
    });
    await check('Estimate: tab keyboard navigation and document actions', async () => {
      const first = page.getByRole('tab').first(); await first.focus();
      await page.keyboard.press('ArrowRight');
      await expect(page.getByRole('tab').nth(1)).toHaveAttribute('aria-selected', 'true');
      await expect(page.getByRole('tabpanel')).toHaveAttribute('aria-labelledby', await page.getByRole('tab').nth(1).getAttribute('id'));
      await page.keyboard.press('End'); await expect(page.getByRole('tab').last()).toBeFocused();
      await page.keyboard.press('Home'); await expect(first).toBeFocused();
      await page.getByRole('tab', { name: 'Documents', exact: true }).click();
      await expect(page.getByRole('tabpanel')).toContainText(/Document/);
      await first.click();
    });
    await check('Audit dialog: accessible name, focus trap, Escape, focus return', async () => {
      const trigger = page.getByRole('button', { name: 'Audit Trail', exact: true }).first();
      await trigger.click(); const dialog = page.getByRole('dialog', { name: 'Audit Trail', exact: true });
      await expect(dialog).toBeVisible();
      await page.keyboard.press('Shift+Tab');
      assert.equal(await page.evaluate(() => !!document.activeElement.closest('[data-pilot-dialog]')), true);
      await page.keyboard.press('Tab');
      assert.equal(await page.evaluate(() => !!document.activeElement.closest('[data-pilot-dialog]')), true);
      await page.keyboard.press('Escape'); await expect(dialog).toHaveCount(0); await expect(trigger).toBeFocused();
    });
    await check('Timeline: stage details retain canonical label and keyboard dismissal', async () => {
      const stage = page.locator('[data-testid="workflow-progress"] button[data-current="true"]');
      await stage.click(); const dialog = page.getByRole('dialog'); await expect(dialog).toBeVisible();
      await expect(dialog.locator('h3')).toHaveText('DGM Verification');
      await page.keyboard.press('Escape'); await expect(dialog).toHaveCount(0); await expect(stage).toBeFocused();
    });
    for (const screen of ['dashboard', 'estimate']) {
      await page.goto('http://localhost:5173/' + (screen === 'dashboard' ? 'dashboard' : 'estimates/3406'), { waitUntil: 'networkidle' });
      for (const dark of [false, true]) {
        await theme(page, dark);
        for (const mobile of [false, true]) {
          const label = `${screen}-${dark ? 'dark' : 'light'}-${mobile ? 'mobile' : 'desktop'}`;
          await page.setViewportSize(mobile ? { width: 375, height: 812 } : { width: 1440, height: 1000 });
          await page.waitForTimeout(350);
          await check(label + ': no page or main horizontal overflow', async () => {
            const widths = await overflow(page);
            assert.ok(widths.document <= widths.viewport + 1, JSON.stringify(widths));
            assert.ok(widths.main[1] <= widths.main[0] + 1, JSON.stringify(widths));
            assert.ok(widths.page[1] <= widths.page[0] + 1, JSON.stringify(widths));
          });
          await check(label + ': rendered text contrast', async () => {
            const scan = await contrast(page); results.contrast.push({ label, ...scan });
            assert.deepEqual(scan.failures, []);
          });
        }
      }
    }
    await check('Mobile navigation: search, keyboard focus and dismissal', async () => {
      await page.goto('http://localhost:5173/dashboard');
      await page.getByRole('button', { name: 'Open navigation (Ctrl+B)' }).click();
      const search = page.getByRole('searchbox', { name: 'Search menu' });
      await search.fill('estimate');
      await expect(page.locator('#app-navigation').getByRole('link', { name: 'My Estimates', exact: true })).toBeVisible();
      await page.keyboard.press('Tab');
      assert.equal(await page.evaluate(() => !!document.activeElement.closest('#app-navigation')), true);
      await page.keyboard.press('Escape'); await expect(page.locator('#app-navigation')).toHaveCount(0);
    });
    await check('Reduced motion disables pilot transitions', async () => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      assert.equal(await page.locator('.quick-action-card').first().evaluate(el => getComputedStyle(el).transitionDuration), '0s');
    });
    await check('Existing record unchanged after read-only checks', async () => {
      const current = await api(page, '/estimates/3406');
      for (const key of ['Status', 'CurrentOwner', 'Version', 'SignatureHash', 'CertificateID', 'IsDigitallySigned']) assert.equal(current.data[key], initial.data[key], key);
      assert.deepEqual(current.data.Abstract, initial.data.Abstract);
    });
    // Verify shared-style isolation on every non-pilot dashboard in both themes.
    for (const role of ['dgm', 'gm', 'cgm', 'dop', 'ed', 'md', 'soradmin', 'director_admin', 'finance_clerk', 'finance_manager', 'finance_head', 'tender_officer', 'site_engineer', 'billing_officer', 'admin_officer']) {
      const p = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
      await login(p, role); await p.waitForTimeout(1100);
      await check(role + ': non-pilot styles unchanged in both themes', async () => {
        assert.equal(await p.locator('.pilot-shell').count(), 0);
        for (const dark of [false, true]) {
          // Let the existing (non-pilot) 200-300ms theme transitions settle.
          await theme(p, dark); await p.waitForTimeout(450);
          const enabled = await fingerprint(p);
          const count = await p.evaluate(() => { const styles = [...document.querySelectorAll('style[data-vite-dev-id]')].filter(s => (s.dataset.viteDevId.includes('pilot.css') || s.dataset.viteDevId.includes('manager-dashboard.css'))); styles.forEach(s => s.sheet.disabled = true); return styles.length; });
          assert.equal(count, 2);
          const disabled = await fingerprint(p);
          await p.evaluate(() => [...document.querySelectorAll('style[data-vite-dev-id]')].filter(s => (s.dataset.viteDevId.includes('pilot.css') || s.dataset.viteDevId.includes('manager-dashboard.css'))).forEach(s => s.sheet.disabled = false));
          assert.deepEqual(enabled, disabled);
        }
      });
      await p.close();
    }
    await check('No browser runtime errors or HTTP 5xx during pilot checks', async () => { assert.deepEqual(results.pageErrors, []); assert.deepEqual(results.serverErrors, []); });
  } finally { await browser.close(); }
  results.passed = results.checks.filter(c => c.status === 'passed').length;
  results.failed = results.checks.filter(c => c.status === 'failed').length;
  save(); console.log('RESULT', results.passed, 'passed', results.failed, 'failed');
  if (results.failed) process.exitCode = 1;
})().catch(error => { results.fatal = error.stack; save(); console.error(error.stack); process.exitCode = 1; });
