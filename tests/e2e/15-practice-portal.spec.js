const {test,expect}=require('@playwright/test');
const fs=require('node:fs');
const path=require('node:path');
const dir=process.env.HMWSSB_E2E_FIXTURE_DIR;
test.describe('Practice public portal through generated bill',()=>{
  test.describe.configure({mode:'serial'});
  test.skip(!process.env.PROCUREMENT_LAB_ENABLED||!dir,'Requires disposable practice runner');
  let fixture;
  test.beforeAll(()=>{fixture=JSON.parse(fs.readFileSync(path.join(dir,'practice-portal.json'),'utf8'));});
  async function staffSignIn(page,username){
    await page.goto('/login');await page.locator('input[name="username"]').fill(username);await page.locator('input[name="password"]').fill('password123');await page.locator('button[type="submit"]').click();await page.waitForURL('**/dashboard');
  }
  async function review(page,decision,remarks){
    await page.goto('/procurement-lab/operations');await page.getByRole('button',{name:'Registration reviews',exact:true}).click();
    await page.getByRole('button',{name:'Review '+fixture.company,exact:true}).click();
    await page.getByLabel('Decision',{exact:true}).selectOption(decision);await page.getByLabel('Mandatory decision remarks',{exact:true}).fill(remarks);
    await page.getByRole('button',{name:'Record registration decision',exact:true}).click();
    await expect(page.getByRole('status')).toContainText('Records updated successfully.');
  }
  test('public search, NIT download, registration corrections, approval and sealed bid receipt',async({page,browser})=>{
    test.setTimeout(120000);
    await page.goto('/procurement-lab');await expect(page.getByRole('heading',{name:'Tender notices'})).toBeVisible();
    await page.getByLabel('Search title or reference').fill(fixture.title);await page.getByRole('button',{name:'Search tenders',exact:true}).click();
    await page.getByRole('link',{name:fixture.title,exact:true}).click();await expect(page.getByRole('heading',{name:fixture.title,exact:true})).toBeVisible();
    const download=page.waitForEvent('download');await page.getByRole('button',{name:'Download NIT',exact:true}).click();expect((await download).suggestedFilename()).toContain('UNOFFICIAL');
    await page.goto('/procurement-lab/register');
    await page.getByLabel('Company name',{exact:true}).fill(fixture.company);await page.getByLabel('Email address',{exact:true}).fill(fixture.email);
    await page.getByLabel('Password · at least 12 characters').fill(fixture.password);await page.getByLabel('Organization',{exact:true}).selectOption({index:1});
    await page.getByRole('checkbox',{name:'I confirm that the company details and uploaded documents are test data for this demonstration environment.'}).check();await page.getByRole('button',{name:'Create account',exact:true}).click();
    await expect(page.getByRole('status')).toContainText('local test mailbox');
    const mail=fs.readdirSync(process.env.PROCUREMENT_LAB_MAILBOX).map(f=>JSON.parse(fs.readFileSync(path.join(process.env.PROCUREMENT_LAB_MAILBOX,f),'utf8'))).find(m=>m.to===fixture.email);
    expect(mail).toBeTruthy();const url=new URL(mail.url);await page.goto(url.pathname+url.search);
    await page.getByRole('button',{name:'Verify email',exact:true}).click();await expect(page.getByRole('status')).toContainText('Test email verified');
    await page.getByRole('link',{name:'Sign in as contractor',exact:true}).click();await page.getByLabel('Email address',{exact:true}).fill(fixture.email);await page.getByLabel('Password',{exact:true}).fill(fixture.password);
    await page.getByRole('button',{name:'Sign in as contractor',exact:true}).click();await expect(page.getByRole('heading',{name:fixture.company,exact:true})).toBeVisible();
    await page.locator('#file-Registration').setInputFiles(path.join(dir,'synthetic-evidence.pdf'));await page.getByRole('button',{name:'Upload registration document',exact:true}).click();
    await page.getByRole('button',{name:'Submit registration for review',exact:true}).click();await expect(page.getByText('Awaiting the authorized Tender Officer. Registration evidence is locked during review.')).toBeVisible();
    const context=await browser.newContext(),officer=await context.newPage();
    try{
      await staffSignIn(officer,'tender_officer');await review(officer,'ChangesRequested','Replace synthetic evidence with the corrected practice copy');
      await page.reload();await expect(page.getByText('Replace synthetic evidence with the corrected practice copy',{exact:true})).toBeVisible();
      await page.locator('#file-Registration').setInputFiles(path.join(dir,'synthetic-evidence.pdf'));await page.getByRole('button',{name:'Upload registration document',exact:true}).click();
      await page.getByRole('button',{name:'Submit registration for review',exact:true}).click();await expect(page.getByText('Awaiting the authorized Tender Officer. Registration evidence is locked during review.')).toBeVisible();
      await review(officer,'Approved','Corrected fictional registration approved; technical qualification remains separate');
      await page.reload();await expect(page.locator('.lab-status-Approved')).toHaveText('Approved');
      await page.goto('/procurement-lab/tenders/'+fixture.id);
      await page.locator('#file-Technical').setInputFiles(path.join(dir,'synthetic-evidence.pdf'));await page.getByRole('button',{name:'Upload technical document',exact:true}).click();
      await page.getByRole('checkbox',{name:/^Technical document/}).waitFor();
      await page.locator('#file-Financial').setInputFiles(path.join(dir,'synthetic-evidence.pdf'));await page.getByRole('button',{name:'Upload financial document',exact:true}).click();
      await page.getByRole('checkbox',{name:/^Technical document/}).check();await page.getByRole('checkbox',{name:/^Financial document/}).check();
      await page.getByLabel('Financial offer · INR').fill('9876.54');await page.getByRole('checkbox',{name:/I reviewed published version/}).check();
      await page.getByRole('button',{name:'Submit sealed bid',exact:true}).click();await expect(page.getByRole('heading',{name:'Bid submission receipt'})).toBeVisible();
      const receiptDownload=page.waitForEvent('download');await page.getByRole('button',{name:'Download receipt'}).click();expect((await receiptDownload).suggestedFilename()).toContain('UNOFFICIAL-receipt-');
      await page.reload();await expect(page.getByRole('heading',{name:'Bid submission receipt'})).toBeVisible();
      await officer.goto('/procurement-lab/operations');await officer.getByRole('button',{name:'Manage '+fixture.reference,exact:true}).click();
      await expect(officer.locator('tbody tr').first().locator('td').nth(3)).toHaveText('Sealed');await expect(officer.getByRole('button',{name:'Financial documents',exact:true})).toBeDisabled();
      await expect(officer.getByRole('button',{name:'Technical documents',exact:true})).toBeDisabled();
      await page.setViewportSize({width:390,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
      if(process.env.HMWSSB_E2E_SCREENSHOT_DIR)await page.screenshot({path:path.join(process.env.HMWSSB_E2E_SCREENSHOT_DIR,'contractor-committed-receipt.png'),fullPage:true});
    }finally{await context.close();}
  });
  test('scheduled evaluation, Director contract sequence, commencement and measured bill generation',async({page,browser})=>{
    test.setTimeout(180000);
    const {journey}=require('../../server/tests/practice-journey.cjs'),db=require('../../server/config/db');
    const j=await journey('http://127.0.0.1:5002');
    try{
      await j.waitClosed({close:fixture.close});
      await staffSignIn(page,'tender_officer');await page.goto('/procurement-lab/operations');await page.getByRole('button',{name:'Manage '+fixture.reference,exact:true}).click();
      await page.getByRole('button',{name:'Close submissions',exact:true}).click();await page.getByRole('button',{name:'Open technical envelopes',exact:true}).click();
      await page.getByRole('button',{name:'Technical documents',exact:true}).click();
      const technicalDownload=page.waitForEvent('download');await page.getByRole('button',{name:'Download Technical document 1',exact:true}).click();expect((await technicalDownload).suggestedFilename()).toContain('SYNTHETIC-Technical');
      await page.getByLabel('Qualification',{exact:true}).selectOption('yes');await page.getByLabel('Technical remarks',{exact:true}).fill('Synthetic tender evidence reviewed and qualified');
      await page.getByRole('button',{name:'Record technical decision',exact:true}).click();
      await expect(page.locator('tbody tr').first().locator('td').nth(3)).toHaveText('Sealed');
      await page.getByRole('button',{name:'Finalize technical evaluation',exact:true}).click();await page.getByRole('button',{name:'Open qualified financial envelopes',exact:true}).click();
      await expect(page.locator('tbody tr').first().locator('td').nth(3)).toContainText('9,876.54');
      await page.getByRole('button',{name:'Financial documents',exact:true}).click();
      const financialDownload=page.waitForEvent('download');await page.getByRole('button',{name:'Download Financial document 1',exact:true}).click();expect((await financialDownload).suggestedFilename()).toContain('SYNTHETIC-Financial');
      await page.getByRole('button',{name:'Rank qualified offers',exact:true}).click();await page.getByRole('button',{name:'Identify L1',exact:true}).click();
      await expect(page.getByText(/Status: L1Identified/)).toBeVisible();
      const directorContext=await browser.newContext(),director=await directorContext.newPage();
      try{
        await staffSignIn(director,'director_admin');await director.goto('/procurement-lab/contracts/'+fixture.id);
        const record=async label=>{const row=director.locator('.practice-stage').filter({has:director.getByRole('heading',{name:label,exact:true})});await row.getByLabel('Document reference').fill('UNOFFICIAL-BROWSER-'+label);await row.getByRole('button',{name:label,exact:true}).click();await expect(row.locator('.practice-state')).toHaveText('completed');};
        await record('Award Approved');await record('LOA Issued');await record('Work Order Issued');await record('Agreement Executed');
        await director.getByLabel('Site Engineer',{exact:true}).selectOption(String(fixture.engineerId));await record('Site Engineer Assignment');
      }finally{await directorContext.close();}
      const engineerContext=await browser.newContext(),engineer=await engineerContext.newPage();
      try{
        await staffSignIn(engineer,'site_engineer');await engineer.goto('/procurement-lab/contracts/'+fixture.id);
        await engineer.getByLabel('Document reference').fill('UNOFFICIAL-BROWSER-COMMENCEMENT');await engineer.getByRole('button',{name:'Work Commencement',exact:true}).click();await expect(engineer.locator('.practice-completed')).toHaveCount(7);
      }finally{await engineerContext.close();}
      const result=await j.finish({id:fixture.id,eid:fixture.eid},{contracts:false});expect(result.status).toBe('SubmittedToFinance');
      const billingContext=await browser.newContext(),billing=await billingContext.newPage();
      try{
        await staffSignIn(billing,'billing_officer');await billing.goto('/billing/'+result.billId);
        await expect(billing.getByRole('heading',{name:new RegExp('Bill LAB-BILL-'+fixture.eid)})).toBeVisible();
        const download=billing.waitForEvent('download');await billing.getByRole('button',{name:'Download bill PDF',exact:true}).click();expect((await download).suggestedFilename()).toContain('UNOFFICIAL-LAB-BILL');
        if(process.env.HMWSSB_E2E_SCREENSHOT_DIR){fs.writeFileSync(path.join(process.env.HMWSSB_E2E_SCREENSHOT_DIR,'browser-estimate-to-bill.json'),JSON.stringify({estimateId:fixture.eid,publicationId:fixture.id,...result,preparation:'Actual approval APIs',registrationAndBidding:'Browser',evaluationAndContracts:'Browser',executionAndBill:'Actual APIs and bill browser page',syntheticOnly:true},null,2));await billing.screenshot({path:path.join(process.env.HMWSSB_E2E_SCREENSHOT_DIR,'practice-generated-bill.png'),fullPage:true});}
      }finally{await billingContext.close();}
    }finally{/* The Playwright worker owns the shared DB pool across journey files. */}
  });
});
