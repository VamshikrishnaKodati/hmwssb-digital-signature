const {test,expect}=require('@playwright/test');
const fs=require('node:fs');
const path=require('node:path');

test('real estimate-to-bill APIs followed by every finance desk through recorded cheque issuance',async({browser})=>{
  test.skip(!process.env.PROCUREMENT_LAB_ENABLED||!process.env.HMWSSB_E2E_FIXTURE_DIR,'Requires disposable procurement runner');
  test.setTimeout(180000);
  const {journey}=require('../../server/tests/practice-journey.cjs'),db=require('../../server/config/db');
  const j=await journey('http://127.0.0.1:5002');
  const draft=await j.draft('Browser estimate to cheque acceptance');
  const company=await j.register('Browser cheque acceptance contractor');await company.approve();const offer=await j.prepareOffer(company);
  const p=await j.publish(draft,1500),bid=await j.bid(company,p,offer);expect(bid.status).toBe(201);
  await j.waitClosed(p);for(const action of ['close','technical-opening'])await j.action(p,action);
  await j.action(p,'technical-evaluation',{results:[{submissionId:bid.data.submissionId,qualified:true,remarks:'Test technical evidence reviewed'}]});
  for(const action of ['technical-finalize','financial-opening','financial-evaluation','identify-l1'])await j.action(p,action);
  const bill=await j.finish(p),billNo='LAB-BILL-'+p.eid,cheque='LAB-NONPAYABLE-BROWSER-'+bill.billId;
  const errors=[],stages=[];
  for(const role of ['finance_clerk','finance_manager','finance_head']) {
    const context=await browser.newContext(),page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
    try {
      await page.goto('/login');await page.locator('[name=username]').fill(role);await page.locator('[name=password]').fill('password123');await page.locator('button[type=submit]').click();await page.waitForURL('**/dashboard');
      await page.goto('/finance?billId='+bill.billId);await expect(page.getByRole('heading',{name:'Finance Workflow'})).toBeVisible();
      if(role==='finance_clerk'){
        await page.getByRole('button',{name:'Awaiting Inward',exact:true}).click();
        const row=page.getByRole('row').filter({has:page.getByText(billNo,{exact:true})});
        await expect(row).toContainText(Number(bill.billAmount).toLocaleString('en-IN'));
        await row.getByRole('button',{name:'Record Inward',exact:true}).click();
        await expect(page.getByRole('dialog',{name:'Record Inward',exact:true})).toBeVisible();
        expect(Number(await page.getByLabel('Checked bill amount',{exact:true}).inputValue())).toBe(bill.billAmount);
        await expect(page.getByLabel('Checked bill amount',{exact:true})).toHaveAttribute('readonly','');
        await page.getByLabel('Inward Number',{exact:true}).fill('LAB-UI-INWARD-'+bill.billId);
        await page.getByRole('dialog').getByRole('button',{name:'Record Inward',exact:true}).click();await expect(page.getByRole('dialog')).toHaveCount(0);
        await page.getByRole('button',{name:'Inward',exact:true}).click();await row.getByRole('button',{name:'Verify',exact:true}).click();await expect(row).toHaveCount(0);stages.push('Inward','Verification');
      } else if(role==='finance_manager'){
        const row=page.getByRole('row').filter({has:page.getByText(billNo,{exact:true})});await expect(row).toContainText('Verified');
        await row.getByRole('button',{name:'Recommend',exact:true}).click();await expect(row).toContainText('Recommended');stages.push('Recommended');
      } else {
        const row=page.getByRole('row').filter({has:page.getByText(billNo,{exact:true})});await row.getByRole('button',{name:'Approve',exact:true}).click();
        await expect(row).toContainText('Approved');await row.getByRole('button',{name:'Issue Cheque',exact:true}).click();
        await page.getByLabel('Cheque Number',{exact:true}).fill(cheque);await page.getByLabel('Cheque Date',{exact:true}).fill('2026-12-08');
        await page.getByRole('dialog').getByRole('button',{name:'Issue Cheque',exact:true}).click();await expect(page.getByRole('dialog')).toHaveCount(0);
        await expect(row).toContainText('Cheque issued');await expect(row).toContainText(cheque);stages.push('Approved','ChequeIssued');
        await page.setViewportSize({width:390,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
        if(process.env.HMWSSB_JOURNEY_EVIDENCE_DIR)await page.screenshot({path:path.join(process.env.HMWSSB_JOURNEY_EVIDENCE_DIR,'cheque-issued-mobile.png'),fullPage:true});
        await page.setViewportSize({width:1440,height:1000});if(process.env.HMWSSB_JOURNEY_EVIDENCE_DIR)await page.screenshot({path:path.join(process.env.HMWSSB_JOURNEY_EVIDENCE_DIR,'cheque-issued-desktop.png'),fullPage:true});
      }
    } finally {await context.close();}
  }
  expect(errors).toEqual([]);
  const payments=(await db.query('SELECT "PaymentAmount","TransactionRef" FROM "BillingPayments" WHERE "BillID"=$1',[bill.billId])).rows;
  expect(payments.length).toBe(1);expect(Number(payments[0].PaymentAmount)).toBe(bill.billAmount);expect(payments[0].TransactionRef).toBe(cheque);
  const evidence={hybridJourney:true,upstream:'Actual isolated APIs',finance:'Actual browser interactions',estimateId:p.eid,bill,stages,payments,pageErrors:errors};
  if(process.env.HMWSSB_JOURNEY_EVIDENCE_DIR)fs.writeFileSync(path.join(process.env.HMWSSB_JOURNEY_EVIDENCE_DIR,'browser-estimate-to-cheque.json'),JSON.stringify(evidence,null,2));
});
