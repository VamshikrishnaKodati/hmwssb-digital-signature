const { test, expect } = require('@playwright/test');
const fs = require('node:fs');

test.use({ baseURL: process.env.REPORTS_TEST_URL || 'http://localhost:5174' });
const reportNames = ['Estimate Register', 'Pending Estimates', 'Approved Estimates', 'Tender Report', 'Agency Report', 'Work Progress Report', 'Billing Report', 'Estimate Movement'];
const officer = (permissions = ['reports.view','estimate.view']) => ({ UserID:42,Username:'browser-security-test',Name:'Browser Security Test',Designation:'SoRAdmin',IsActive:true,Permissions:permissions });
const rows = [{ EstimateID:42,EstimateNo:'BROWSER-TEST',NameOfWork:'Browser fixture only',Status:'Submitted',FinancialYear:'2026-27',GrandTotal:'100.00' },{ EstimateID:43,EstimateNo:'BROWSER-SECOND',NameOfWork:'Second browser fixture',Status:'Signed',FinancialYear:'2026-27',GrandTotal:'200.00' }];
const summaryFixture = () => ({
  asOf:'2026-12-07T11:00:00Z',timezone:'Asia/Kolkata',filters:{dateBasis:'created'},
  kpis:{total:2,pending:1,historicallyApproved:1,currentlyApproved:1,reverted:0,totalValue:'300.00',valueCoverage:2,verifiedApprovedValue:'200.00',approvedValueCoverage:1,overdue:0},
  monthly:[{label:'2026-12',count:2,value:'300.00'}],movements:[{label:'2026-12',submissions:2,approvals:1}],statuses:[{label:'Submitted',count:1},{label:'Signed',count:1}],
  bottlenecks:[{label:'DGM',count:1,ageCoverage:1,oldestMinutes:30,medianMinutes:30}],ageing:[{label:'Under 1 day',count:1},{label:'Unavailable',count:0}],sla:[{label:'Unavailable',count:1}],
  processing:{meanMinutes:10,medianMinutes:10,sampleCount:1,byUser:[{userId:2,sampleCount:1,meanMinutes:10,medianMinutes:10}],unmatchedActions:0},
  coverage:{pending:1,aged:1,slaTracked:0},modules:Object.fromEntries(['tender','agency','progress','billing','finance'].map(key=>[key,{state:'unavailable',reason:'Requires an existing module permission'}])),
});
async function openNavigation(page) {
  await page.getByRole('button',{name:'Open navigation (Ctrl+B)',exact:true}).click();
  await expect(page.getByRole('navigation',{name:'Primary navigation',exact:true})).toBeVisible();
}
async function setup(page,{stored=officer(),current=officer(),failProfile=false}={}) {
  const state={current,reportRequests:0,exportPaths:[],requests:[],failSummary:false,summary:summaryFixture(),reportRows:rows};
  await page.addInitScript(user=>{localStorage.setItem('user',JSON.stringify(user));localStorage.setItem('token','synthetic-browser-test')},stored);
  // Browser-only fixtures: every API request is intercepted; no production data
  // is fabricated, no real login is used and no server records are changed.
  await page.route('**/api/**',async route=>{
    const url=new URL(route.request().url());state.requests.push(url.pathname+url.search);
    const respond=data=>route.fulfill({json:{success:true,data}});
    if(url.pathname==='/api/auth/profile') return failProfile?route.fulfill({status:503,json:{error:'Test profile unavailable'}}):respond(state.current);
    if(url.pathname==='/api/reports/options') return respond({financialYears:['2026-27'],statuses:['Submitted','Signed'],regions:[],zones:[],divisions:[],circles:[{id:1,name:'Moula Ali'}],wards:[]});
    if(url.pathname==='/api/reports/analytics/records') {
      if(url.searchParams.get('format')==='csv') return route.fulfill({contentType:'text/csv',headers:{'Content-Disposition':'attachment; filename="analytics-records.csv"'},body:'EstimateNo\nBROWSER-TEST'});
      const selected=url.searchParams.get('metric')==='pending'?rows.slice(0,1):rows;
      return respond({rows:selected,total:selected.length,page:1,pageSize:20});
    }
    if(url.pathname==='/api/reports/analytics') {state.reportRequests++;return state.failSummary?route.fulfill({status:500,json:{error:'Test analytics unavailable'}}):respond(state.summary)}
    if(url.pathname.startsWith('/api/reports/')) {state.reportRequests++;return respond(state.reportRows)}
    if(url.pathname==='/api/exports/estimates') return respond(rows);
    if(url.pathname.startsWith('/api/exports/')) {state.exportPaths.push(url.pathname);return route.fulfill({contentType:url.pathname.endsWith('/pdf')?'application/pdf':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',headers:{'Content-Disposition':'attachment; filename="test-estimate.'+(url.pathname.endsWith('/pdf')?'pdf':'xlsx')+'"'},body:'Browser document fixture only'})}
    if(url.pathname==='/api/dashboard/stats') return respond({role:'SecurityTest'});
    return respond({count:0});
  });
  return state;
}

test('stored grants cannot expose report navigation or direct URLs',async({page})=>{
  const state=await setup(page,{current:officer([])});await page.goto('/reports');await expect(page).toHaveURL(/\/dashboard$/);await openNavigation(page);await expect(page.locator('a[href="/reports"]')).toHaveCount(0);expect(state.reportRequests).toBe(0);
});
test('authorized workspace preserves eight reports and both document formats',async({page})=>{
  const state=await setup(page);await page.goto('/reports');await expect(page.getByRole('heading',{name:'Reports & Analytics'})).toBeVisible();await openNavigation(page);await expect(page.locator('a[href="/reports"]').first()).toBeVisible();await page.keyboard.press('Escape');
  await page.getByRole('tab',{name:'Report Library',exact:true}).click();
  for(const name of reportNames){const button=page.getByRole('button',{name:new RegExp('^'+name)});await button.focus();await page.keyboard.press('Enter');await expect(page.getByRole('heading',{name,exact:true})).toBeVisible();await expect(page.getByRole('cell',{name:'BROWSER-TEST',exact:true})).toBeVisible()}
  const csv=page.waitForEvent('download');await page.getByRole('button',{name:'Export CSV',exact:true}).click();await csv;
  await page.getByRole('tab',{name:'Document Exports',exact:true}).click();await page.getByRole('button',{name:'Search estimates',exact:true}).click();await page.getByRole('button',{name:/^BROWSER-TEST/}).click();
  for(const format of ['PDF','Excel']){const download=page.waitForEvent('download');await page.getByRole('button',{name:'Download Complete '+format,exact:true}).click();await download}
  expect(state.exportPaths).toEqual(['/api/exports/42/pdf','/api/exports/42/excel']);
});
test('report access does not imply document export permission',async({page})=>{
  await setup(page,{current:officer(['reports.view'])});await page.goto('/reports');await expect(page.getByRole('heading',{name:'Reports & Analytics'})).toBeVisible();await expect(page.getByRole('tab',{name:'Document Exports',exact:true})).toHaveCount(0);
});
test('fresh grants supersede the old login snapshot',async({page})=>{
  await setup(page,{stored:officer([])});await page.goto('/reports');await expect(page.getByRole('heading',{name:'Reports & Analytics'})).toBeVisible();await openNavigation(page);await expect(page.locator('a[href="/reports"]').first()).toBeVisible();
});
test('revocation on focus removes navigation and closes loaded reports',async({page})=>{
  const state=await setup(page);await page.goto('/reports');await expect(page.getByRole('heading',{name:'Reports & Analytics'})).toBeVisible();state.current=officer([]);await page.evaluate(()=>window.dispatchEvent(new Event('focus')));await expect(page).toHaveURL(/\/dashboard$/);await openNavigation(page);await expect(page.locator('a[href="/reports"]')).toHaveCount(0);
});
test('disabled accounts cannot retain reports through local storage',async({page})=>{
  await setup(page,{current:{...officer(),IsActive:false}});await page.goto('/reports');await expect(page).toHaveURL(/\/dashboard$/);await openNavigation(page);await expect(page.locator('a[href="/reports"]')).toHaveCount(0);
});
test('failed profile verification never trusts stored report grants',async({page})=>{
  const state=await setup(page,{failProfile:true});await page.goto('/reports');await expect(page).toHaveURL(/\/dashboard$/);expect(state.reportRequests).toBe(0);
});
test('filters, chart drill-down, matching CSV, definitions and keyboard tabs work',async({page})=>{
  const state=await setup(page);await page.goto('/reports');await expect(page.getByRole('button',{name:/^Pending approvals/})).toBeVisible();
  await page.getByRole('combobox',{name:'Financial year',exact:true}).selectOption('2026-27');await page.getByRole('combobox',{name:'Circle',exact:true}).selectOption('1');await page.getByRole('button',{name:'Apply selection',exact:true}).click();
  await expect.poll(()=>state.requests.some(url=>url.startsWith('/api/reports/analytics?')&&url.includes('circleId=1')&&url.includes('financialYear=2026-27'))).toBe(true);
  await page.getByRole('button',{name:/^Pending approvals/}).click();await expect(page.getByText('1 matching estimates',{exact:true})).toBeVisible();
  const download=page.waitForEvent('download');await page.getByRole('button',{name:'Export matching CSV',exact:true}).click();await download;
  await page.getByText('Metric definitions and limitations',{exact:true}).click();await expect(page.getByText(/Pending covers Submitted through ED Approved/)).toBeVisible();
  await page.getByRole('tab',{name:'Analytics',exact:true}).focus();await page.keyboard.press('ArrowRight');await expect(page.getByRole('tab',{name:'Report Library',exact:true})).toHaveAttribute('aria-selected','true');
});
test('empty and error selections remain distinct and retry recovers',async({page})=>{
  const state=await setup(page);state.failSummary=true;await page.goto('/reports');await expect(page.getByRole('alert')).toContainText('Test analytics unavailable');state.failSummary=false;state.summary={...summaryFixture(),kpis:{...summaryFixture().kpis,total:0,pending:0,historicallyApproved:0,currentlyApproved:0,totalValue:'0.00',verifiedApprovedValue:null,approvedValueCoverage:0,valueCoverage:0},monthly:[],movements:[],statuses:[],bottlenecks:[],ageing:[],sla:[],processing:{sampleCount:0,meanMinutes:null,medianMinutes:null,byUser:[],unmatchedActions:0},coverage:{pending:0,aged:0,slaTracked:0}};
  await page.getByRole('button',{name:'Retry',exact:true}).click();await expect(page.getByText('No recorded activity in this selection').first()).toBeVisible();await expect(page.getByRole('heading',{name:'Approval processing time'})).toBeVisible();await expect(page.getByText('Unavailable',{exact:true}).first()).toBeVisible();
});
for(const [device,width,height] of [['desktop',1440,1000],['tablet',768,1024],['mobile',375,812]]) for(const theme of ['light','dark']) test(`${device} ${theme}: accessible layout and screenshot`,async({page})=>{
  const errors=[];page.on('pageerror',error=>errors.push(error.message));await page.setViewportSize({width,height});await setup(page);await page.addInitScript(t=>{localStorage.setItem('hmwssb-theme',t)},theme);await page.goto('/reports');await expect(page.getByRole('button',{name:/^Pending approvals/})).toBeVisible();await expect(page.getByRole('tablist',{name:'Reports workspace'})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
  const labels=await page.locator('.ra-filters input,.ra-filters select').evaluateAll(elements=>elements.every(el=>Boolean(el.closest('label'))));expect(labels).toBe(true);
  fs.mkdirSync('artifacts/reports-analytics',{recursive:true});await page.screenshot({path:`artifacts/reports-analytics/after-${device}-${theme}.png`,fullPage:true});expect(errors).toEqual([]);
});

for(const [device,width,height] of [['desktop',1920,1080],['tablet',768,1024],['mobile',375,812]]) for(const theme of ['light','dark']) test(`${device} ${theme}: wide report columns stay readable inside the panel`,async({page})=>{
  await page.setViewportSize({width,height});const state=await setup(page);
  state.reportRows=rows.map(row=>({...row,WorkID:'EST/2026-27/166/0001',RegionID:2,ZoneID:9,DivisionID:17,CircleID:4,WardID:198,WorkCategory:'Water Supply',GSTPercent:'18.00',LSProvision:'700.00',Version:1,CreatedBy:57,CreatedDate:'2026-12-07T10:52:26.463Z',CurrentOwner:94,IsDigitallySigned:false,DigitallySignedBy:null,DigitallySignedDate:null,IsCompleted:false,CompletedDate:null,ActionTakenReport:null,SubmissionDate:'2026-12-07T10:53:40.838Z',WardCode:'166',Sequence:1,Description:'Recorded work details for the replacement of a water supply main, including connections and reinstatement.',LastModifiedBy:57}));
  await page.addInitScript(t=>localStorage.setItem('hmwssb-theme',t),theme);await page.goto('/reports?tab=library');
  const region=page.getByRole('region',{name:'Report records',exact:true});await expect(region).toBeVisible();
  const table=region.locator('table');await expect(table.locator('th')).toHaveCount(Object.keys(state.reportRows[0]).length);
  const sizes=await table.evaluate(el=>({header:el.tHead.getBoundingClientRect().height,row:el.tBodies[0].rows[0].getBoundingClientRect().height,scrolls:el.parentElement.scrollWidth>el.parentElement.clientWidth,nowrap:getComputedStyle(el.querySelector('th')).whiteSpace}));
  expect(sizes.header).toBeLessThan(90);expect(sizes.row).toBeLessThan(180);expect(sizes.scrolls).toBe(true);expect(sizes.nowrap).toBe('nowrap');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
  await region.focus();await page.keyboard.press('ArrowRight');await expect.poll(()=>region.evaluate(el=>el.scrollLeft)).toBeGreaterThan(0);
  await region.evaluate(el=>{el.scrollLeft=el.scrollWidth});await expect(table.getByRole('columnheader',{name:/Last Modified By/})).toBeInViewport();
  await region.evaluate(el=>{el.scrollLeft=0});
  const download=page.waitForEvent('download');await page.getByRole('button',{name:'Export CSV',exact:true}).click();const csv=fs.readFileSync(await (await download).path(),'utf8');expect(csv).toContain('LastModifiedBy');expect(csv).toContain('EST/2026-27/166/0001');
  await page.screenshot({path:`artifacts/reports-analytics/library-${device}-${theme}.png`,fullPage:true});
});
