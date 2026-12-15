const { chromium, expect } = require('@playwright/test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const report = { checks: [], unexpectedWrites: [], runtimeErrors: [] };
const save = () => fs.writeFileSync(__dirname + '/ui-checks.json', JSON.stringify(report, null, 2));
async function check(name, fn) {
  try { await fn(); report.checks.push({ name, status: 'passed' }); console.log('PASS', name); }
  catch (e) { report.checks.push({ name, status: 'failed', error: e.message }); console.log('FAIL', name, e.message.slice(0, 200)); }
  save();
}
(async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    page.setDefaultTimeout(10000); page.setDefaultNavigationTimeout(15000);
    page.on('pageerror', e => report.runtimeErrors.push(e.message));
    let fail = true, requests = 0;
    await page.route('**/api/**', route => {
      const req = route.request();
      if (req.url().endsWith('/workflow/3406/approve/request-otp')) {
        requests++;
        return route.fulfill({ status: fail ? 503 : 200, contentType: 'application/json', body: JSON.stringify(fail
          ? { error: 'Unable to deliver OTP email. Please retry or contact your administrator to check email delivery.' }
          : { message: 'OTP sent to your email', sentTo: 't***t@example.invalid', resendIn: 30, expiresIn: 300 }) });
      }
      if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method()) && !req.url().endsWith('/auth/login')) {
        report.unexpectedWrites.push(req.url()); return route.abort();
      }
      return route.continue();
    });
    await page.goto('http://localhost:5173/login');
    await page.locator('[name=username]').fill('dgm'); await page.locator('[name=password]').fill('password123');
    await page.locator('[type=submit]').click(); await page.waitForURL('**/dashboard');
    await page.goto('http://localhost:5173/estimates/3406', { waitUntil: 'networkidle' });
    await check('DGM Forward reports failed delivery without showing OTP Sent', async () => {
      await page.getByRole('button', { name: 'Forward to GM', exact: true }).click();
      await expect(page.getByText('Unable to deliver OTP email.', { exact: false }).first()).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Confirm DGM Approval' })).toBeVisible();
      await expect(page.getByText('OTP Sent', { exact: true })).toHaveCount(0);
      await expect(page.getByRole('button', { name: 'Send OTP', exact: true })).toBeEnabled();
      await page.screenshot({ path: __dirname + '/dgm-delivery-failure.png' });
    });
    await check('Retry enters OTP verification only after accepted delivery', async () => {
      fail = false; await page.getByRole('button', { name: 'Send OTP', exact: true }).click();
      await expect(page.getByText('OTP Sent', { exact: true })).toBeVisible();
      await expect(page.getByText('t***t@example.invalid', { exact: true })).toBeVisible();
      await expect(page.getByRole('button', { name: /Resend OTP \(/ })).toBeDisabled();
      await expect(page.getByRole('button', { name: 'Verify & Approve', exact: true })).toBeDisabled();
      assert.equal(requests, 2);
      await page.screenshot({ path: __dirname + '/dgm-delivery-success.png' });
    });
    await check('Mobile OTP modal fits without horizontal overflow', async () => {
      await page.setViewportSize({ width: 375, height: 812 });
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await expect(page.getByRole('button', { name: 'Verify & Approve', exact: true })).toBeVisible();
      await page.screenshot({ path: __dirname + '/dgm-otp-mobile.png' });
    });
    await check('No approval/signature writes or browser runtime errors', async () => {
      assert.deepEqual(report.unexpectedWrites, []); assert.deepEqual(report.runtimeErrors, []);
    });
  } finally { await browser.close(); save(); }
  if (report.checks.some(c => c.status === 'failed')) process.exitCode = 1;
})().catch(e => { report.fatal = e.stack; save(); console.error(e.message); process.exitCode = 1; });
