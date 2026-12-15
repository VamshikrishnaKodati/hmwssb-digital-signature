const { chromium, expect } = require('@playwright/test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const fixture = require('../estimate-unslop/fixture.cjs');
const contrast = require('./contrast-helper.cjs');
const results = []; const errors = []; const mutations = [];
async function check(name, fn) {
  try { await fn(); results.push({ name, status: 'passed' }); console.log('PASS', name); }
  catch (error) { results.push({ name, status: 'failed', error: error.message }); console.log('FAIL', name, error.message.slice(0, 300)); }
  fs.writeFileSync(path.join(__dirname, 'form-checks.json'), JSON.stringify({ results, errors, mutations }, null, 2));
}
(async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/api/**', route => {
      if (!['GET', 'HEAD', 'OPTIONS'].includes(route.request().method()) && !route.request().url().endsWith('/auth/login')) { mutations.push(route.request().url()); return route.abort(); }
      return route.continue();
    });
    await fixture(page);
    await check('Original two-item example retains totals and actions', async () => {
      await expect(page.locator('.ew-sum-grand')).toContainText('76,434.00');
      await expect(page.locator('.ew-sum-grand')).toContainText('13,758.12');
      await expect(page.locator('.ew-sum-grand')).toContainText('90,192.12');
      for (const name of ['Save', 'Preview', 'Upload', 'Reset', 'My Estimates']) await expect(page.getByRole('button', { name, exact: true })).toBeVisible();
    });
    await check('Inline Apply retains quantity and edit action', async () => {
      await page.getByRole('button', { name: 'Done editing', exact: true }).click();
      await expect(page.locator('.ew-grid-row').filter({ hasText: 'BRICK-001' })).toContainText('41,058.00');
      await page.getByRole('button', { name: 'Edit item BRICK-001', exact: true }).click();
      await expect(page.locator('input[id$="_Qty"]')).toHaveValue('9');
    });
    for (const dark of [false, true]) {
      if ((await page.locator('html').getAttribute('class') || '').includes('dark') !== dark) await page.getByRole('button', { name: dark ? 'Switch to dark mode' : 'Switch to light mode' }).click();
      for (const width of [1440, 768, 375]) {
        await page.setViewportSize({ width, height: width === 375 ? 812 : 1000 });
        await page.locator('main').evaluate(el => el.scrollTo(0, 0)); await page.mouse.move(0, 0); await page.waitForTimeout(300);
        await check(`${dark ? 'dark' : 'light'} ${width}px: responsive overflow and contrast`, async () => {
          const sizes = await page.evaluate(() => ({ viewport: innerWidth, document: document.documentElement.scrollWidth, main: [document.querySelector('main').clientWidth, document.querySelector('main').scrollWidth] }));
          assert.ok(sizes.document <= width + 1, JSON.stringify(sizes));
          assert.ok(sizes.main[1] <= sizes.main[0] + 1, JSON.stringify(sizes));
          const scan = await contrast(page);
          assert.deepEqual(scan.failures, []);
        });
        if (width !== 768) {
          const name = `after-${dark ? 'dark' : 'light'}-${width === 375 ? 'mobile' : 'desktop'}`;
          await page.screenshot({ path: path.join(__dirname, name + '.png') });
          if (width === 375) {
            await page.locator('.ew-summary-panel').scrollIntoViewIfNeeded();
            await page.screenshot({ path: path.join(__dirname, name + '-summary.png') });
          }
        }
      }
    }
    await page.setViewportSize({ width: 1440, height: 1000 });
    await check('Existing GST selection recalculates and restores the same totals', async () => {
      await page.locator('#gst').selectOption('5'); await expect(page.locator('.ew-sum-grand')).toContainText('80,255.70');
      await page.locator('#gst').selectOption('18'); await expect(page.locator('.ew-sum-grand')).toContainText('90,192.12');
    });
    await check('Existing reimbursement and LS dialogs retain local calculations', async () => {
      await page.getByRole('button', { name: 'Add Reimbursement', exact: true }).click();
      let dialog = page.getByRole('dialog');
      await dialog.locator('textarea').fill('Test reimbursement'); await dialog.locator('input[type=number]').fill('500');
      await dialog.getByRole('button', { name: 'Add Item', exact: true }).click();
      await expect(page.locator('.ew-sum-grand')).toContainText('90,692.12');
      await page.getByRole('button', { name: 'Add LS Provision', exact: true }).click();
      dialog = page.getByRole('dialog');
      await dialog.locator('textarea').fill('Test LS provision'); await dialog.locator('input[type=number]').fill('100');
      await dialog.getByRole('button', { name: 'Add LS Provision', exact: true }).click();
      await expect(page.locator('.ew-sum-grand')).toContainText('90,792.12');
      await expect(page.locator('.ew-sum-grand')).toContainText('13,758.12');
    });
    await check('Preview retains the unsaved A4 document and keyboard controls', async () => {
      await page.getByRole('button', { name: 'Preview', exact: true }).click();
      const preview = page.getByRole('dialog', { name: 'Estimate preview' }); await expect(preview).toBeVisible();
      await expect(page.locator('#estimate-preview-doc')).toContainText('90,792.12');
      await preview.getByRole('button', { name: 'Close', exact: true }).click(); await expect(preview).toHaveCount(0);
      await page.locator('#name-of-work').focus(); await page.keyboard.press('Tab');
      assert.ok(await page.evaluate(() => document.activeElement !== document.body));
    });
    await check('Required-field validation still prevents saving incomplete metadata', async () => {
      await page.getByRole('button', { name: 'Save', exact: true }).click();
      await expect(page.locator('#loc-details')).toContainText('Name of Work is required');
      assert.deepEqual(mutations, []);
    });
    await check('No browser runtime errors or business mutations', async () => { assert.deepEqual(errors, []); assert.deepEqual(mutations, []); });
  } finally { await browser.close(); }
  console.log('RESULT', results.filter(r => r.status === 'passed').length, 'passed', results.filter(r => r.status === 'failed').length, 'failed');
  if (results.some(r => r.status === 'failed')) process.exitCode = 1;
})().catch(error => { console.error(error.stack); process.exitCode = 1; });

