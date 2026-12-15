const {test,expect}=require('@playwright/test');
const fs=require('node:fs');
const path=require('node:path');
const fixtures=process.env.HMWSSB_E2E_FIXTURE_DIR;

test.describe('Shared institutional workspace against isolated services',()=>{
  test.skip(!process.env.PROCUREMENT_LAB_ENABLED || !fixtures,'Requires disposable procurement runner');

  test('public services, guidance, keyboard access and responsive forms work without overflow',async({page})=>{
    const errors=[];page.on('pageerror',error=>errors.push(error.message));
    for(const width of [1440,768,390]) {
      await page.setViewportSize({width,height:900});
      for(const [route,title] of [['/procurement-lab','Tender notices'],['/procurement-lab/register','Register your company'],['/procurement-lab/sign-in','Contractor sign-in'],['/procurement-lab/guide','How to participate']]) {
        await page.goto(route);await expect(page.getByRole('heading',{name:title,exact:true})).toBeVisible();
        await expect(page.getByRole('navigation',{name:'Procurement navigation'})).toBeVisible();
        expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
      }
    }
    await page.goto('/procurement-lab');
    await page.keyboard.press('Tab');await expect(page.getByRole('link',{name:'Skip to content'})).toBeFocused();
    await page.keyboard.press('Enter');await expect(page.locator('#lab-content')).toBeFocused();
    await page.getByRole('navigation',{name:'Procurement navigation'}).getByRole('link',{name:'How to participate'}).click();
    await expect(page.getByRole('heading',{name:'How to participate',exact:true})).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('staff shortcuts reuse role visibility, theme switching and mobile navigation',async({browser})=>{
    const fixture=JSON.parse(fs.readFileSync(path.join(fixtures,'practice-contract.json'),'utf8'));
    for(const role of ['TenderOfficer','DirectorOfAdministration','SiteEngineer']) {
      const context=await browser.newContext(),page=await context.newPage();
      const errors=[];page.on('pageerror',error=>errors.push(error.message));
      try {
        await page.addInitScript(session=>{localStorage.setItem('token',session.token);localStorage.setItem('user',JSON.stringify(session.user));},fixture.sessions[role]);
        await page.goto('/dashboard');
        const nav=page.getByRole('navigation',{name:'Workspace shortcuts'});
        await expect(nav.getByRole('link',{name:'Procurement',exact:true})).toBeVisible();
        await expect(nav.getByRole('link',{name:'Prepare Estimate',exact:true})).toHaveCount(0);
        await expect(nav.getByRole('link',{name:'Finance',exact:true})).toHaveCount(0);
        await nav.getByRole('link',{name:'Procurement',exact:true}).click();
        await expect(page.getByRole('heading',{name:'Contracts',exact:true})).toBeVisible();
        await page.getByRole('button',{name:'Switch to dark mode',exact:true}).click();
        await expect(page.locator('html')).toHaveClass(/dark/);
        await page.getByRole('button',{name:'Switch to light mode',exact:true}).click();
        await page.setViewportSize({width:390,height:844});
        expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
        await page.getByRole('button',{name:/Open navigation/}).click();
        await expect(page.getByRole('navigation',{name:'Primary navigation',exact:true})).toBeVisible();
        await page.keyboard.press('Escape');
        expect(errors).toEqual([]);
      } finally {await context.close();}
    }
  });
});
