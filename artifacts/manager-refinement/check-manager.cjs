const { chromium, expect } = require('@playwright/test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const contrast = require('./contrast-helper.cjs');
const baseline = JSON.parse(fs.readFileSync(path.join(__dirname, 'baseline-data.json')));
const results = [];
async function check(name, fn) {
  try { await fn(); results.push({ name, status: 'passed' }); console.log('PASS', name); }
  catch (error) { results.push({ name, status: 'failed', error: error.message }); console.log('FAIL', name, error.message.slice(0, 180)); }
  fs.writeFileSync(path.join(__dirname, 'manager-checks.json'), JSON.stringify(results, null, 2));
}
(async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    await page.goto('http://localhost:5173/login');
    await page.evaluate(() => localStorage.setItem('hmwssb.nav.drawer', JSON.stringify({ pinned: true, expanded: true })));
    await page.locator('[name=username]').fill('manager');
    await page.locator('[name=password]').fill('password123');
    await page.locator('[type=submit]').click(); await page.waitForURL('**/dashboard');
    await page.waitForTimeout(4500);
    await check('All 19 existing dashboard links retain their destinations', async () => {
      const links = await page.locator('main a').evaluateAll(all => all.map(a => a.getAttribute('href')).sort());
      assert.deepEqual(links, baseline.links.map(a => a.href).sort());
    });
    await check('Eight ordered stages retain baseline counts; role and pending state are distinct', async () => {
      await expect(page.locator('.manager-approval-flow > li')).toHaveCount(8);
      for (const stage of baseline.stats.body.data.managerDashboard.pipeline ? ['Draft', 'DGM', 'GM', 'CGM', 'DOP', 'ED', 'MD', 'Approved'] : []) {
        await expect(page.locator(`[data-stage="${stage}"] .manager-stage-count`)).toContainText(String(baseline.stats.body.data.managerDashboard.pipeline[stage]));
      }
      await expect(page.locator('[data-own-role]')).toHaveAttribute('data-stage', 'Draft');
      await expect(page.locator('[data-pending]')).toHaveAttribute('data-stage', 'DGM');
      await expect(page.locator('[data-stage="Approved"]')).not.toHaveAttribute('data-pending');
      await page.locator('[data-stage="DGM"] a').click();
      await expect(page).toHaveURL(/createdBy=me&stage=DGM/);
      await expect(page.locator('.manager-dashboard-shell')).toHaveCount(0);
      await page.goto('http://localhost:5173/dashboard');
    });
    await check('Sidebar pinning, favourites and search survive refresh', async () => {
      await page.locator('#app-navigation').getByRole('button', { name: 'Add My Estimates to favorites' }).click();
      assert.ok(await page.evaluate(() => JSON.parse(localStorage.getItem('hmwssb.nav.favorites')).includes('/estimates')));
      await page.reload(); await page.locator('[data-testid="dashboard-shell"]').waitFor();
      await expect(page.locator('#app-navigation')).toBeVisible();
      await expect(page.locator('#app-navigation').getByText('Pinned Modules', { exact: true })).toBeVisible();
      const search = page.getByRole('searchbox', { name: 'Search menu' });
      await search.fill('measurement');
      await expect(page.locator('#app-navigation').getByRole('link', { name: 'Measurement Book' })).toBeVisible();
      await expect(page.locator('#app-navigation').getByRole('link', { name: 'Dashboard', exact: true })).toHaveCount(0);
      await search.fill('');
      await page.getByRole('button', { name: 'Unpin drawer', exact: true }).click();
      await expect(page.locator('#app-navigation')).toHaveCount(0);
      await page.getByRole('button', { name: 'Open navigation (Ctrl+B)' }).click();
      await page.getByRole('button', { name: 'Pin drawer open' }).click();
      await page.reload(); await page.locator('[data-testid="dashboard-shell"]').waitFor();
      await expect(page.locator('#app-navigation')).toBeVisible();
      // Restore the test browser's original favourites before comparison shots.
      await page.locator('#app-navigation').getByRole('button', { name: 'Remove My Estimates from favorites' }).first().click();
    });
    for (const dark of [false, true]) {
      if ((await page.locator('html').getAttribute('class') || '').includes('dark') !== dark) await page.getByRole('button', { name: dark ? 'Switch to dark mode' : 'Switch to light mode' }).click();
      for (const width of [1440, 1024, 768, 375]) {
        await page.setViewportSize({ width, height: width === 375 ? 812 : 1000 });
        await page.mouse.move(0, 0); await page.locator('main').evaluate(el => el.scrollTo(0, 0));
        await page.waitForTimeout(400);
        await check(`${dark ? 'dark' : 'light'} ${width}px: connected pipeline, no overflow, text contrast`, async () => {
          const metrics = await page.evaluate(() => {
            const main = document.querySelector('main');
            const li = document.querySelector('.manager-approval-flow > li');
            return { viewport: innerWidth, document: document.documentElement.scrollWidth, main: [main.clientWidth, main.scrollWidth], connector: getComputedStyle(li, '::after').content, direction: getComputedStyle(document.querySelector('.manager-approval-flow')).gridTemplateColumns };
          });
          assert.ok(metrics.document <= width + 1, JSON.stringify(metrics));
          assert.ok(metrics.main[1] <= metrics.main[0] + 1, JSON.stringify(metrics));
          assert.notEqual(metrics.connector, 'none');
          assert.deepEqual((await contrast(page)).failures, []);
        });
        if ([1440, 375].includes(width)) {
          const name = `after-dashboard-${dark ? 'dark' : 'light'}-${width === 375 ? 'mobile' : 'desktop'}`;
          await page.screenshot({ path: path.join(__dirname, name + '.png') });
          if (width === 375) {
            await page.locator('.manager-approval').scrollIntoViewIfNeeded();
            await page.screenshot({ path: path.join(__dirname, name + '-pipeline.png') });
            await page.locator('[data-testid="operational-overview"]').scrollIntoViewIfNeeded();
            await page.screenshot({ path: path.join(__dirname, name + '-kpis.png') });
          }
        }
      }
    }
    await check('New stylesheet has no effect on Estimate Details', async () => {
      await page.goto('http://localhost:5173/estimates/3406', { waitUntil: 'networkidle' });
      const fingerprint = () => page.evaluate(() => [...document.querySelectorAll('main, header, h1, h2, p, td')].map(e => { const s = getComputedStyle(e); return [s.color, s.backgroundColor, s.fontSize, s.padding, s.width]; }));
      const enabled = await fingerprint();
      await page.evaluate(() => [...document.querySelectorAll('style[data-vite-dev-id]')].filter(s => s.dataset.viteDevId.includes('manager-dashboard.css')).forEach(s => s.sheet.disabled = true));
      assert.deepEqual(await fingerprint(), enabled);
    });
  } finally { await browser.close(); }
  const passed = results.filter(r => r.status === 'passed').length;
  const failed = results.length - passed;
  console.log('RESULT', passed, 'passed', failed, 'failed');
  if (failed) process.exitCode = 1;
})().catch(error => { console.error(error.stack); process.exitCode = 1; });
