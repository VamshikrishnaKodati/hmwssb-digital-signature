const { expect } = require('@playwright/test');
module.exports = async function fixture(page) {
  await page.goto('http://localhost:5173/login');
  await page.locator('[name=username]').fill('manager');
  await page.locator('[name=password]').fill('password123');
  await page.locator('[type=submit]').click();
  await page.waitForURL('**/dashboard');
  await page.goto('http://localhost:5173/estimates/new', { waitUntil: 'networkidle' });
  for (const [code, quantity] of [['BARR-HW-001', '6'], ['BRICK-001', '9']]) {
    await page.getByRole('button', { name: 'Add Estimate Item' }).click();
    await page.getByRole('combobox', { name: 'Search estimate item' }).fill(code);
    await page.locator('[data-result-index="0"]').first().click();
    await page.locator('input[id$="_Qty"]').fill(quantity);
    if (code === 'BARR-HW-001') await page.getByRole('button', { name: 'Done editing', exact: true }).click();
  }
  await expect(page.locator('.ew-sum-grand')).toContainText('90,192.12');
  await page.waitForTimeout(4000);
};
