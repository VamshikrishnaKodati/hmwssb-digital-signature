// Real API journeys for the isolated runner; never imported by production.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const assert = require('node:assert/strict');
const database = new URL(process.env.DATABASE_URL).pathname.slice(1);
if (!/^hmwssb_reports_test_\d+_\d+$/.test(database) || database !== process.env.HMWSSB_ISOLATED_TEST_DB)
  throw new Error('Browser fixture setup requires the isolated database');
const dir = process.env.HMWSSB_E2E_FIXTURE_DIR;
if (!dir) throw new Error('Browser fixture directory is required');
const tokens = {};
async function api(method, route, body, user = 'manager') {
  const response = await fetch('http://127.0.0.1:5002/api' + route, {
    method, headers: { 'Content-Type':'application/json', ...(tokens[user] ? { Authorization:'Bearer ' + tokens[user] } : {}) },
    body:body == null ? undefined : JSON.stringify(body),
  });
  const json = await response.json();
  assert.ok(response.ok, `${method} ${route}: ${response.status} ${JSON.stringify(json)}`);
  return json.success === true ? json.data : json;
}
const day = n => new Date(Date.now() + n * 86400000).toISOString().slice(0,10);
(async () => {
  for (const user of ['manager','dgm','gm','cgm','dop','ed','md','director_admin','tender_officer'])
    tokens[user] = (await api('POST','/auth/login',{ username:user,password:'password123' },user)).token;
  const regions = await api('GET','/lookups/regions');
  const wards = await api('GET','/lookups/wards');
  const items = await api('GET','/items?limit=1000');
  async function estimate(label) {
    const est = await api('POST','/estimates',{
      NameOfWork:`Isolated browser ${label}`, WorkCategory:'Water Supply', RegionID:regions[0].RegionID, WardID:wards[0].WardID,
      GSTPercent:18, LSProvision:0, AdditionalItems:[],
      Items:items.slice(0,3).map(item=>({ItemID:item.ItemID,Category:item.Category,FormulaType:item.FormulaType,Unit:item.Unit,Rate:item.Rate,N:3,L:2,B:1,D:1})),
    });
    const eid = est.EstimateID || est.estimateId;
    for (const [action,user] of [['submit','manager'],['approve','dgm'],['sign','gm'],['cgm-submit','cgm'],['dop-approve','dop'],['ed-approve','ed'],['md-final','md']]) {
      await api('POST',`/workflow/${eid}/${action}/request-otp`,{},user);
      const codes = JSON.parse(fs.readFileSync(path.join(os.tmpdir(),'hmwssb-e2e/dev-otp.json'),'utf8'));
      const purposes = {submit:'submission',approve:'dgm_approve',sign:'signature','cgm-submit':'cgm_submit','dop-approve':'dop_approve','ed-approve':'ed_approve','md-final':'md_final'};
      const otp = codes[`${est.EstimateNo}::${purposes[action]}`];
      assert.ok(otp?.code, `OTP not captured for ${action}`);
      await api('POST',`/workflow/${eid}/${action}`,{otpCode:otp.code,...(action==='sign'?{certificateId:'HMWSSB-DSC-T3-001'}:{})},user);
    }
    await api('POST',`/workflow/${eid}/generate-fcn`,{},'director_admin');
    await api('POST',`/workflow/${eid}/generate-admin-sanction`,{sanctionNo:`AS-BROWSER-${eid}`},'director_admin');
    await api('POST',`/workflow/${eid}/assign-ts-authority`,{AuthorityRole:'GM'},'director_admin');
    await api('POST',`/workflow/${eid}/approve-ts`,{remarks:'Isolated browser fixture'},'gm');
    return {eid,estNo:est.EstimateNo};
  }
  fs.mkdirSync(dir,{recursive:true});
  fs.writeFileSync(path.join(dir,'t2-eid.json'),JSON.stringify(await estimate('E2E T2 Test - draft management')));
  for (const filename of ['t3-tender.json','t4-tender.json']) {
    const est = await estimate(filename);
    const tender = await api('POST','/tender',{
      EstimateID:est.eid,TenderType:'Open',TenderCategory:'Water Supply',BiddingType:'Two Cover',ReferenceNo:`REF-BROWSER-${est.eid}`,
      TenderInvitingAuthority:'Executive Engineer, HMWSSB',OfficerInvitingBids:'Dy. Executive Engineer',BidOpeningAuthority:'Superintending Engineer',
      PreBidMeetingDate:day(-4),BidStartDate:day(-3),BidEndDate:day(7),TechnicalBidOpeningDate:day(7),BidValidity:90,EMD:50000,TenderFee:1000,
      CompletionPeriod:'6 months',ScopeOfWork:'Supply and laying of distribution network',EligibilityCriteria:'Registered contractor, 3 yrs exp',
      RequiredDocuments:'GST, PAN',PerformanceSecurity:'5%',EvaluationType:'Percentage',
    },'tender_officer');
    fs.writeFileSync(path.join(dir,filename),JSON.stringify({...est,tenderId:tender.TenderID}));
  }
  console.log('Created isolated browser fixtures through authorized workflow APIs');
})().catch(error=>{console.error(error.message);process.exitCode=1});
