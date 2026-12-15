const { chromium } = require('playwright');
const path = require('node:path');
const fs = require('node:fs');
(async () => {
  const browser = await chromium.launch({ headless: true });
  const captures = [];
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    await page.goto('http://localhost:5173/login');
    await page.evaluate(() => localStorage.setItem('hmwssb.nav.drawer', JSON.stringify({ pinned: true, expanded: true })));
    await page.locator('[name=username]').fill('manager');
    await page.locator('[name=password]').fill('password123');
    await page.locator('[type=submit]').click();
    await page.waitForURL('**/dashboard');
    await page.waitForTimeout(4500);
    async function capture(name) {
      await page.screenshot({ path: path.join(__dirname, name + '.png'), fullPage: true });
      captures.push({ name, viewport: page.viewportSize(), url: page.url() });
      console.log(name);
    }
    for (const screen of ['dashboard', 'estimate']) {
      await page.goto('http://localhost:5173/' + (screen === 'dashboard' ? 'dashboard' : 'estimates/3406'), { waitUntil: 'networkidle' });
      for (const theme of ['light', 'dark']) {
        const dark = await page.locator('html').evaluate(el => el.classList.contains('dark'));
        if (dark !== (theme === 'dark')) await page.getByRole('button', { name: theme === 'dark' ? 'Switch to dark mode' : 'Switch to light mode' }).click();
        for (const mobile of [false, true]) {
          await page.setViewportSize(mobile ? { width: 375, height: 812 } : { width: 1440, height: 1000 });
          await page.locator('main').evaluate(el => el.scrollTo({ top: 0, behavior: 'instant' }));
          await page.waitForTimeout(450);
          const name = `after-${screen}-${theme}-${mobile ? 'mobile' : 'desktop'}`;
          await capture(name);
          if (screen === 'estimate') {
            await page.locator('.pilot-detail-content').scrollIntoViewIfNeeded();
            await capture(name + '-records');
          } else if (mobile) {
            await page.locator('[data-testid="operational-overview"]').scrollIntoViewIfNeeded();
            await capture(name + '-kpis');
          }
        }
      }
    }
    fs.writeFileSync(path.join(__dirname, 'screenshots.json'), JSON.stringify(captures, null, 2));
  } finally { await browser.close(); }
})().catch(error => { console.error(error.stack); process.exitCode = 1; });
