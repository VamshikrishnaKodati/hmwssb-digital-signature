const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');
const fixtureFile = process.env.HMWSSB_E2E_FIXTURE_DIR && path.join(process.env.HMWSSB_E2E_FIXTURE_DIR,'practice-contract.json');
test.describe('Practice contract sequence against real isolated APIs', () => {
  test.skip(!process.env.PROCUREMENT_LAB_ENABLED || !fixtureFile,'Requires disposable practice regression runner');
  let fixture;
  test.beforeAll(() => { fixture = JSON.parse(fs.readFileSync(fixtureFile,'utf8')); });
  async function signIn(page, role) {
    await page.addInitScript(session => {
      localStorage.setItem('token',session.token); localStorage.setItem('user',JSON.stringify(session.user));
    },fixture.sessions[role]);
    await page.goto(`/procurement-lab/contracts/${fixture.id}`);
    await expect(page.getByRole('heading',{name:'Contract to commencement'})).toBeVisible();
    await expect(page.getByRole('list',{name:'Mandatory contract sequence'})).toBeVisible();
  }
  const stage = (page,label) => page.locator('.practice-stage').filter({has:page.getByRole('heading',{name:label,exact:true})});
  async function record(page,label,reference) {
    const row = stage(page,label);
    await row.getByLabel('Document reference').fill(reference);
    await row.getByRole('button',{name:label,exact:true}).click();
    await expect(row.locator('.practice-state')).toHaveText('completed');
  }
  test('Tender Officer can inspect the sequence but cannot issue Director documents', async ({page}) => {
    await signIn(page,'TenderOfficer');
    await page.goto('/dashboard');
    await page.getByRole('link',{name:'Open procurement',exact:true}).click();
    await expect(page).toHaveURL(/\/procurement-lab\/contracts$/);
    await page.getByRole('button',{name:/Open navigation/}).click();
    await page.getByRole('navigation',{name:'Primary navigation',exact:true}).getByRole('link',{name:/^Procurement/}).click();
    await expect(page).toHaveURL(/\/procurement-lab\/contracts$/);
    await page.locator(`.practice-records a[href="/procurement-lab/contracts/${fixture.id}"]`).click();
    await expect(page.getByRole('list',{name:'Mandatory contract sequence'})).toBeVisible();
    await expect(stage(page,'Award Approved').getByRole('button',{name:'Award Approved',exact:true})).toBeDisabled();
    await expect(stage(page,'Award Approved')).toContainText('Requires the authorized Director');
    await expect(page.getByText(/Demonstration environment/)).toBeVisible();
    await expect(page.locator('.practice-stage')).toHaveCount(7);
  });
  test('Director follows award → LOA → order → agreement → assignment with unavailable actions disabled', async ({page}) => {
    await signIn(page,'DirectorOfAdministration');
    await expect(stage(page,'Work Order Issued').getByRole('button',{name:'Work Order Issued',exact:true})).toBeDisabled();
    await expect(stage(page,'Work Order Issued')).toContainText('Complete LOA Issued first');
    await expect(stage(page,'Agreement Executed').getByRole('button',{name:'Agreement Executed',exact:true})).toBeDisabled();
    if(process.env.HMWSSB_E2E_SCREENSHOT_DIR)await page.screenshot({path:path.join(process.env.HMWSSB_E2E_SCREENSHOT_DIR,'practice-contract-desktop.png'),fullPage:true});
    await record(page,'Award Approved','LAB-BROWSER-AWARD');
    await record(page,'LOA Issued','LAB-BROWSER-LOA');
    await record(page,'Work Order Issued','LAB-BROWSER-WO');
    await expect(stage(page,'Work Commencement').getByRole('button',{name:'Work Commencement',exact:true})).toBeDisabled();
    await expect(page.getByText(/Work order issuance alone does not authorize physical work/)).toBeVisible();
    const downloadEvent = page.waitForEvent('download');
    await stage(page,'Work Order Issued').getByRole('button',{name:'Download record'}).click();
    const download = await downloadEvent; expect(download.suggestedFilename()).toBe('UNOFFICIAL-LAB-WORK_ORDER.pdf');
    await record(page,'Agreement Executed','LAB-BROWSER-AGREEMENT');
    await stage(page,'Site Engineer Assignment').getByLabel('Site Engineer',{exact:true}).selectOption(String(fixture.engineerId));
    await record(page,'Site Engineer Assignment','LAB-BROWSER-ASSIGNMENT');
    await expect(stage(page,'Work Commencement').getByRole('button',{name:'Work Commencement',exact:true})).toBeDisabled();
    await expect(stage(page,'Work Commencement')).toContainText('Only the assigned Site Engineer');
  });
  test('Assigned Site Engineer commences only after all preceding stages', async ({page}) => {
    await signIn(page,'SiteEngineer');
    await expect(stage(page,'Agreement Executed').locator('.practice-state')).toHaveText('completed');
    await record(page,'Work Commencement','LAB-BROWSER-COMMENCEMENT');
    await expect(page.locator('.practice-completed')).toHaveCount(7);
    await page.reload();
    await expect(page.locator('.practice-completed')).toHaveCount(7);
    await expect(page.getByRole('button',{name:'Work Commencement',exact:true})).toHaveCount(0);
  });
  test('Mobile timeline wraps and exposes keyboard focus without page overflow', async ({page}) => {
    await page.setViewportSize({width:390,height:844});
    await signIn(page,'DirectorOfAdministration');
    await expect(page.locator('.practice-stage')).toHaveCount(7);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.getByRole('button',{name:'Refresh',exact:true}).focus();
    await expect(page.getByRole('button',{name:'Refresh',exact:true})).toBeFocused();
    expect(await page.getByRole('button',{name:'Refresh',exact:true}).evaluate(el=>getComputedStyle(el).outlineStyle)).toBe('solid');
    const inputs = await page.locator('.practice-contracts input').count(); expect(inputs).toBe(0);
    if(process.env.HMWSSB_E2E_SCREENSHOT_DIR)await page.screenshot({path:path.join(process.env.HMWSSB_E2E_SCREENSHOT_DIR,'practice-contract-mobile.png'),fullPage:true});
  });
});
