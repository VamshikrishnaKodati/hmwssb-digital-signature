const { chromium, expect } = require('@playwright/test');
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const contrast = require('../unslop-rollout/contrast-helper.cjs');
const report = { checks: [], runtimeErrors: [], responses: [] };
const save = () => fs.writeFileSync(path.join(__dirname, 'checks.json'), JSON.stringify(report, null, 2));
async function check(name, fn) {
  try { await fn(); report.checks.push({ name, status: 'passed' }); console.log('PASS', name); }
  catch (e) { report.checks.push({ name, status: 'failed', error: e.message }); console.log('FAIL', name, e.message.slice(0, 300)); }
  save();
}
(async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    page.on('pageerror', e => report.runtimeErrors.push(e.message));
    page.on('response', r => { if (r.status() >= 400) report.responses.push({ url: r.url(), status: r.status() }); });
    await page.goto('http://localhost:5173/login', { waitUntil: 'networkidle' });
    await check('Original artwork, single branding image, white panel and no overlays', async () => {
      await expect(page.locator('img')).toHaveCount(1);
      await expect(page.locator('img')).toHaveAttribute('src', '/image.png');
      assert.ok(await page.locator('img').evaluate(e => e.complete && e.naturalWidth > 1000 && getComputedStyle(e).opacity === '1'));
      assert.equal(await page.locator('.login-option-a-panel').evaluate(e => getComputedStyle(e).backgroundColor), 'rgb(255, 255, 255)');
      await expect(page.locator('h1')).toHaveText('Sign in');
      await expect(page.locator('.enterprise-login-header')).toHaveCount(0);
    });
    await check('Demo accounts are collapsed by default and keyboard expandable', async () => {
      const toggle = page.getByRole('button', { name: /Demo Accounts/ });
      await expect(toggle).toHaveAttribute('aria-expanded', 'false');
      await expect(page.locator('#login-demo-accounts')).toHaveCount(0);
      await toggle.focus(); await page.keyboard.press('Enter');
      await expect(toggle).toHaveAttribute('aria-expanded', 'true');
      await expect(page.locator('#login-demo-accounts')).toBeVisible();
      await page.getByRole('button', { name: /^Manager(?:\s|$)/ }).click();
      await expect(page.locator('[name=username]')).toHaveValue('manager');
      await expect(page.locator('[name=password]')).toBeFocused();
      assert.ok((await page.locator('[name=password]').inputValue()).length > 0);
      await toggle.click();
      await page.locator('[name=username]').fill(''); await page.locator('[name=password]').fill('');
    });
    for (const dark of [false, true]) {
      await page.locator('html').evaluate((e, dark) => e.classList.toggle('dark', dark), dark);
      for (const [width, height] of [[1440, 1000], [1366, 768], [768, 1024], [375, 812], [320, 740]]) {
        await page.setViewportSize({ width, height }); await page.mouse.move(0, 0); await page.waitForTimeout(250);
        await check(`${dark ? 'Persisted dark preference' : 'Light'} ${width}×${height}: layout, contrast and targets`, async () => {
          assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
          const panel = await page.locator('.login-option-a-panel').boundingBox();
          assert.ok(panel.x >= 0 && panel.x + panel.width <= width + 1);
          const submit = await page.locator('[type=submit]').boundingBox(); assert.ok(submit.y + submit.height <= height);
          for (const sel of ['[name=username]', '[name=password]', '[type=submit]', 'button[aria-label="Show password"]']) {
            const box = await page.locator(sel).boundingBox(); assert.ok(box.height >= 44 && box.width >= 44, sel);
          }
          assert.deepEqual((await contrast(page)).failures, []);
          assert.equal(await page.locator('.login-option-a-panel').evaluate(e => getComputedStyle(e).backgroundColor), 'rgb(255, 255, 255)');
        });
        await page.screenshot({ path: path.join(__dirname, `after-${dark ? 'dark' : 'light'}-${width}.png`) });
      }
    }
    await page.setViewportSize({ width: 375, height: 812 });
    await check('Username Enter, keyboard password visibility and visible focus', async () => {
      await page.locator('[name=username]').fill('manager');
      await page.locator('[name=username]').press('Enter');
      await expect(page.locator('[name=password]')).toBeFocused();
      await page.keyboard.press('Tab');
      const toggle = page.getByRole('button', { name: 'Show password' }); await expect(toggle).toBeFocused();
      assert.equal(await toggle.evaluate(e => getComputedStyle(e).outlineStyle), 'solid');
      await page.keyboard.press('Space'); await expect(page.locator('[name=password]')).toHaveAttribute('type', 'text');
      await page.keyboard.press('Space'); await expect(page.locator('[name=password]')).toHaveAttribute('type', 'password');
    });
    await check('Required-field errors remain visible and prevent login requests', async () => {
      await page.locator('[name=username]').fill(''); await page.locator('[name=password]').fill('');
      let requests = 0; const listener = r => { if (r.url().endsWith('/auth/login')) requests++; };
      page.on('request', listener); await page.locator('[type=submit]').click();
      await expect(page.getByRole('alert').filter({ hasText: 'Username is required.' })).toBeVisible();
      await expect(page.getByRole('alert').filter({ hasText: 'Password is required.' })).toBeVisible();
      assert.equal(requests, 0); page.off('request', listener);
      assert.deepEqual((await contrast(page)).failures, []);
      await page.screenshot({ path: path.join(__dirname, 'validation-mobile.png') });
    });
    await check('Pending authentication keeps existing loading and disabled controls', async () => {
      let release; const gate = new Promise(resolve => { release = resolve; }); let count = 0;
      await page.route('**/auth/login', async route => {
        count++; await gate;
        await route.fulfill({ status: 422, contentType: 'application/json', body: JSON.stringify({ error: 'Test authentication rejected' }) });
      });
      await page.locator('[name=username]').fill('manager'); await page.locator('[name=password]').fill('test-only');
      await page.locator('[type=submit]').click();
      try {
        await expect(page.getByRole('button', { name: 'Signing In...' })).toBeDisabled();
        await expect(page.locator('[name=username]')).toBeDisabled(); await expect(page.locator('[name=password]')).toBeDisabled();
        assert.equal(count, 1);
      } finally { release(); }
      await expect(page.locator('[type=submit]')).toBeEnabled();
      await expect(page.getByRole('alert').filter({ hasText: 'Test authentication rejected' }).first()).toBeVisible();
      await page.unroute('**/auth/login');
    });
    await check('Production build omits demo accounts and retains the artwork', async () => {
      const prod = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
      await prod.goto('http://127.0.0.1:5174/login', { waitUntil: 'networkidle' });
      await expect(prod.getByRole('heading', { name: 'Sign in', exact: true })).toBeVisible();
      await expect(prod.getByRole('button', { name: /Demo Accounts/ })).toHaveCount(0);
      await expect(prod.locator('img')).toHaveAttribute('src', '/image.png');
      assert.ok(await prod.locator('img').evaluate(e => e.complete && e.naturalWidth > 0));
      await prod.screenshot({ path: path.join(__dirname, 'production-desktop.png') });
      await prod.setViewportSize({ width: 375, height: 812 });
      assert.ok(await prod.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await expect(prod.getByRole('button', { name: 'Sign In', exact: true })).toBeInViewport();
      await prod.screenshot({ path: path.join(__dirname, 'production-mobile.png') }); await prod.close();
    });
    await check('No JavaScript runtime errors', async () => assert.deepEqual(report.runtimeErrors, []));
  } finally { await browser.close(); save(); }
  console.log('RESULT', report.checks.filter(c => c.status === 'passed').length, 'passed', report.checks.filter(c => c.status === 'failed').length, 'failed');
  if (report.checks.some(c => c.status === 'failed')) process.exitCode = 1;
})().catch(e => { report.fatal = e.stack; save(); console.error(e.stack); process.exitCode = 1; });
