const { chromium, expect } = require('@playwright/test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const contrast = require('./contrast-helper.cjs');
const report = { checks: [], errors: [], blockedMutations: [] };
const save = () => fs.writeFileSync(path.join(__dirname, 'module-checks.json'), JSON.stringify(report, null, 2));
async function check(name, fn) {
  try { await fn(); report.checks.push({ name, status: 'passed' }); console.log('PASS', name); }
  catch (e) { report.checks.push({ name, status: 'failed', error: e.message }); console.log('FAIL', name, e.message.slice(0, 240)); }
  save();
}
async function login(page, username) {
  await page.goto('http://localhost:5173/login');
  await page.locator('[name=username]').fill(username);
  await page.locator('[name=password]').fill('password123');
  await page.locator('[type=submit]').click();
  await page.waitForURL('**/dashboard');
}
async function go(page, route) { await page.goto('http://localhost:5173' + route, { waitUntil: 'networkidle' }); }
async function fingerprint(page, selector) {
  return page.locator(selector).evaluate(el => [el, ...el.querySelectorAll('*')].map(e => {
    const s = getComputedStyle(e);
    return [s.color, s.backgroundColor, s.fontSize, s.fontFamily, s.padding, s.width, s.height, s.display, s.borderColor];
  }));
}
async function enterpriseStyles(page, disabled) {
  await page.evaluate(disabled => [...document.querySelectorAll('style[data-vite-dev-id]')].filter(s => s.dataset.viteDevId.endsWith('/enterprise.css')).forEach(s => s.sheet.disabled = disabled), disabled);
}
(async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    page.on('pageerror', e => report.errors.push(e.message));
    await page.addInitScript(() => { window.print = () => {}; });
    await page.route('**/api/**', route => {
      if (!['GET', 'HEAD', 'OPTIONS'].includes(route.request().method()) && !route.request().url().endsWith('/auth/login')) { report.blockedMutations.push(route.request().url()); return route.abort(); }
      return route.continue();
    });
    await go(page, '/login');
    await check('Login required-field validation and password visibility', async () => {
      await page.locator('[type=submit]').click();
      await expect(page.locator('[name=username]')).toHaveAttribute('aria-invalid', 'true');
      await expect(page.locator('[name=password]')).toHaveAttribute('aria-invalid', 'true');
      await page.getByRole('button', { name: 'Show password' }).click();
      await expect(page.locator('[name=password]')).toHaveAttribute('type', 'text');
      await page.getByRole('button', { name: 'Hide password' }).click();
    });
    await check('Login light/dark desktop/mobile overflow and sampled text contrast', async () => {
      for (const dark of [false, true]) {
        await page.locator('html').evaluate((e, dark) => e.classList.toggle('dark', dark), dark);
        for (const width of [1440, 375]) {
          await page.setViewportSize({ width, height: width === 375 ? 812 : 1000 });
          await page.mouse.move(0, 0); await page.waitForTimeout(400);
          assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
          assert.deepEqual((await contrast(page)).failures, []);
          await page.screenshot({ path: path.join(__dirname, `login-${dark ? 'dark' : 'light'}-${width}.png`) });
        }
      }
    });
    await page.setViewportSize({ width: 1440, height: 1000 });
    await login(page, 'manager');
    await check('Keyboard skip link moves focus to main content', async () => {
      await page.evaluate(() => document.activeElement.blur());
      await page.keyboard.press('Control+Home');
      await page.getByRole('link', { name: 'Skip to content' }).focus();
      await page.keyboard.press('Enter');
      await expect(page.locator('main')).toBeFocused();
    });
    await go(page, '/estimates');
    await check('Estimate search filters and clearing restores existing rows', async () => {
      const search = page.getByRole('textbox', { name: 'Search estimates' });
      const count = await page.locator('main tbody tr').count(); assert.ok(count > 0);
      await search.fill('unslop-no-match-zzzz'); await page.getByRole('button', { name: 'Search', exact: true }).click();
      await expect(page.getByText('No estimates found', { exact: false }).first()).toBeVisible();
      await search.fill(''); await page.getByRole('button', { name: 'Search', exact: true }).click();
      await expect(page.locator('main tbody tr').first()).toBeVisible();
    });
    await check('Issued estimate preview document is unaffected by enterprise stylesheet', async () => {
      await go(page, '/estimates/3406/preview');
      await page.locator('.estimate-print-document').waitFor();
      const enabled = await fingerprint(page, '.estimate-print-document');
      await enterpriseStyles(page, true);
      assert.deepEqual(await fingerprint(page, '.estimate-print-document'), enabled);
      await enterpriseStyles(page, false);
    });
    await check('Civil print media is unaffected by enterprise stylesheet', async () => {
      await go(page, '/print/estimate/3406/civil'); await page.waitForTimeout(700);
      assert.equal(await page.locator('.enterprise-shell').count(), 0);
      await page.emulateMedia({ media: 'print' });
      const enabled = await fingerprint(page, 'body');
      await enterpriseStyles(page, true); assert.deepEqual(await fingerprint(page, 'body'), enabled);
      await enterpriseStyles(page, false);
      await page.pdf({ path: path.join(__dirname, 'civil-print.pdf'), format: 'A4', printBackground: true });
      await page.emulateMedia({ media: 'screen' });
    });
    for (const [format, magic] of [['pdf', '%PDF'], ['excel', 'PK']]) await check(`Existing ${format} export returns valid file signature`, async () => {
      const result = await page.evaluate(async format => {
        const r = await fetch(`/api/exports/3406/${format}`, { headers: { Authorization: 'Bearer ' + localStorage.getItem('token') } });
        const bytes = new Uint8Array(await r.arrayBuffer());
        return { status: r.status, length: bytes.length, magic: String.fromCharCode(...bytes.slice(0, 4)) };
      }, format);
      assert.equal(result.status, 200); assert.ok(result.length > 1000); assert.ok(result.magic.startsWith(magic));
      report[format + 'Export'] = result;
    });
    await page.evaluate(() => localStorage.clear()); await login(page, 'finance_clerk');
    await go(page, '/finance');
    await check('Finance status filters and inward form open/cancel preserve controls', async () => {
      await page.getByRole('button', { name: 'Awaiting Inward', exact: true }).click();
      await expect(page).toHaveURL(/status=SubmittedToFinance/);
      await page.getByRole('button', { name: 'Record Inward', exact: true }).first().click();
      await expect(page.locator('input[type=number]').first()).toBeVisible();
      await page.getByRole('button', { name: 'Cancel', exact: true }).click();
      await expect(page.locator('input[type=number]').first()).toHaveCount(0);
    });
    await page.evaluate(() => localStorage.clear()); await login(page, 'site_engineer');
    await go(page, '/measurements');
    await check('Measurement entry opens with original fields and cancels without saving', async () => {
      await page.getByRole('button', { name: 'Record Measurement', exact: true }).click();
      for (const id of ['EstimateID', 'DetailID', 'PreviousQty', 'CurrentQty', 'MeasuredDate', 'Remarks']) await expect(page.locator('#' + id)).toBeVisible();
      await page.getByRole('button', { name: 'Cancel', exact: true }).click();
      await expect(page.locator('#CurrentQty')).toHaveCount(0);
    });
    await page.evaluate(() => localStorage.clear()); await login(page, 'soradmin');
    await go(page, '/users/1');
    await check('User edit opens and cancels without updating permissions or user data', async () => {
      await page.getByRole('button', { name: 'Edit User', exact: true }).click();
      await expect(page.getByRole('button', { name: 'Cancel', exact: true })).toBeVisible();
      await page.getByRole('button', { name: 'Cancel', exact: true }).click();
      await expect(page.getByRole('button', { name: 'Edit User', exact: true })).toBeVisible();
    });
    await check('No browser runtime errors or attempted business mutations', async () => {
      assert.deepEqual(report.errors, []); assert.deepEqual(report.blockedMutations, []);
    });
  } finally { await browser.close(); save(); }
  console.log('RESULT', report.checks.filter(c => c.status === 'passed').length, 'passed', report.checks.filter(c => c.status === 'failed').length, 'failed');
  if (report.checks.some(c => c.status === 'failed')) process.exitCode = 1;
})().catch(e => { report.fatal = e.stack; save(); console.error(e.stack); process.exitCode = 1; });
