const {test,expect}=require('@playwright/test');
const path=require('node:path');

test.describe('Illustrated employee sign-in against isolated services',()=>{
  test.skip(!process.env.HMWSSB_ISOLATED_TEST_DB,'Requires the isolated runner');
  test('60:40 desktop composition and compact stacked mobile artwork do not overflow',async({page})=>{
    for(const width of [1440,1280,1024,768,390]) {
      await page.setViewportSize({width,height:900});await page.goto('/login');
      const image=page.getByRole('img',{name:'Illustration of the HMWSSB headquarters',exact:true});await expect(image).toBeVisible();
      expect(await image.evaluate(el=>el.complete&&el.naturalWidth>0)).toBe(true);
      const branding=await page.getByRole('region',{name:'HMWSSB branding',exact:true}).boundingBox(),form=await page.locator('#employee-sign-in').boundingBox();
      if(width>900){expect(branding.width/width).toBeCloseTo(.6,2);expect(form.x).toBeGreaterThanOrEqual(branding.x+branding.width-1);}
      else{expect(form.y).toBeGreaterThanOrEqual(branding.y+branding.height-1);expect((await image.boundingBox()).height).toBeLessThanOrEqual(160);expect(await page.getByLabel('Username',{exact:false}).evaluate(el=>el===document.activeElement)).toBe(false);}
      expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
      expect(await page.getByRole('button',{name:'Sign In',exact:true}).evaluate(el=>getComputedStyle(el).backgroundColor)).toBe('rgb(20, 85, 140)');
      if(process.env.HMWSSB_JOURNEY_EVIDENCE_DIR&&[1440,390].includes(width))await page.screenshot({path:path.join(process.env.HMWSSB_JOURNEY_EVIDENCE_DIR,`login-split-${width}.png`),fullPage:true});
    }
  });
  test('validation, password visibility, keyboard access and recovery guidance remain accessible',async({page})=>{
    await page.goto('/login');await page.getByRole('button',{name:'Sign In',exact:true}).click();
    const username=page.locator('#username'),password=page.locator('#password');
    await expect(page.locator('#username-error')).toHaveText(/Username is required/);await expect(page.locator('#password-error')).toHaveText(/Password is required/);
    await expect(username).toHaveAttribute('aria-describedby','username-error');await expect(password).toHaveAttribute('aria-describedby','password-error');
    await username.fill('manager');await username.press('Enter');await expect(password).toBeFocused();
    await password.fill('visibility-test');await page.getByRole('button',{name:'Show password',exact:true}).click();await expect(password).toHaveAttribute('type','text');
    await page.getByRole('button',{name:'Hide password',exact:true}).click();await expect(password).toHaveAttribute('type','password');
    await page.locator('.login-recovery summary').click();await expect(page.getByText(/Contact your WMS administrator/)).toBeVisible();
    await page.getByRole('link',{name:'Skip to sign in',exact:true}).focus();await page.keyboard.press('Enter');await expect(page.locator('#employee-sign-in')).toBeFocused();
  });
  test('invalid credentials show feedback and valid staff login retains the dashboard flow',async({page})=>{
    const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('/login');
    await page.locator('#username').fill('nonexistent-login-'+Date.now());await page.locator('#password').fill('invalid-test-password');await page.getByRole('button',{name:'Sign In',exact:true}).click();
    await expect(page.locator('#password-error')).toBeVisible();await expect(page).toHaveURL(/\/login$/);
    await page.locator('#username').fill('manager');await page.locator('#password').fill('password123');await page.getByRole('button',{name:'Sign In',exact:true}).click();
    await expect(page).toHaveURL(/\/dashboard$/);expect(errors).toEqual([]);
    await page.evaluate(()=>localStorage.setItem('token','invalid-test-session'));await page.reload();await expect(page).toHaveURL(/\/login$/);
  });
});
