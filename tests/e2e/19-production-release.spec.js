const {test,expect}=require('@playwright/test');
test.describe('Compiled production release',()=>{
  test.skip(!process.env.HMWSSB_PRODUCTION_PREVIEW,'Requires compiled assets and isolated backend');
  test('strict CSP loads branding and sign-in without development services or runtime errors',async({page})=>{
    const errors=[];page.on('pageerror',error=>errors.push(error.message));
    const response=await page.goto('/');
    expect(response.headers()['content-security-policy']).toContain("script-src 'self'");
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole('img',{name:'Illustration of the HMWSSB headquarters',exact:true})).toBeVisible();
    expect(await page.getByRole('img',{name:'Illustration of the HMWSSB headquarters',exact:true}).evaluate(el=>el.complete&&el.naturalWidth>0)).toBe(true);
    await expect(page.getByText('Demo Accounts',{exact:false})).toHaveCount(0);
    await expect(page.locator('a[href*="procurement-lab"]')).toHaveCount(0);
    await page.locator('#username').fill('manager');await page.locator('#password').fill('password123');
    await page.getByRole('button',{name:'Sign In',exact:true}).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.locator('a[href*="procurement-lab"]')).toHaveCount(0);
    await page.goto('/estimates');await expect(page).toHaveURL(/\/estimates$/);
    await expect(page.getByRole('heading',{name:/Estimates/,exact:false}).first()).toBeVisible();
    expect(errors).toEqual([]);
  });
  test('disabled external routes cannot display contractor registration in the release bundle',async({page})=>{
    await page.goto('/procurement-lab/register');
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.locator('a[href*="procurement-lab"]')).toHaveCount(0);
    await page.setViewportSize({width:390,height:844});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  });
});
