// Synthetic fixtures, allowed only in the disposable database created by the runner.
const crypto = require('node:crypto');
const db = require('../config/db');
function guard() {
  const name = new URL(process.env.DATABASE_URL).pathname.slice(1);
  if (!/^hmwssb_procurement_lab_test_\d+$/.test(name) || name !== process.env.HMWSSB_ISOLATED_TEST_DB) throw new Error('Disposable practice test database required');
}
async function actors() {
  guard();
  return (await db.query(`SELECT DISTINCT ON ("Designation") "UserID","Designation","Name" FROM "Users" WHERE "IsActive"=TRUE ORDER BY "Designation","UserID"`)).rows;
}
async function createFixture() {
  guard();
  const users = await actors();
  const director = users.find(u => u.Designation === 'DirectorOfAdministration');
  const officer = users.find(u => u.Designation === 'TenderOfficer');
  const engineer = users.find(u => u.Designation === 'SiteEngineer');
  const region = (await db.query('SELECT "RegionID" FROM "Regions" ORDER BY 1 LIMIT 1')).rows[0].RegionID;
  const id = crypto.randomUUID();
  const estimate = (await db.query(`INSERT INTO "EstimateHeader" ("WorkID","NameOfWork","RegionID","Status","CreatedBy","CurrentOwner") VALUES ($1,'Synthetic contract sequence test',$2,'TSApproved',$3,$3) RETURNING "EstimateID"`,['LAB-TEST-'+id,region,director.UserID])).rows[0].EstimateID;
  const tender = (await db.query(`INSERT INTO "Tender" ("EstimateID","TenderNo","Status","CurrentOwner","EvaluationAuthorityID","ProcurementChannel") VALUES ($1,$2,'L1Identified',$3,$3,'PRACTICE') RETURNING "TenderID"`,[estimate,'LAB-TEST-'+id,officer.UserID])).rows[0].TenderID;
  await db.query(`INSERT INTO "PracticePublication" ("PublicationID","TenderID","RegionID","Version","Snapshot","OpensAt","ClosesAt","TechnicalOpensAt","FinancialOpensAt","TechnicalOpenedAt","TechnicalFinalizedAt","FinancialOpenedAt") VALUES ($1,$2,$3,1,$4,clock_timestamp()-interval '3 days',clock_timestamp()-interval '2 days',clock_timestamp()-interval '1 day',clock_timestamp()-interval '1 day',clock_timestamp()-interval '1 day',clock_timestamp()-interval '1 hour',clock_timestamp()-interval '1 hour')`,[id,tender,region,JSON.stringify({reference:'LAB-'+id.slice(0,8),title:'Synthetic contract sequence test',organization:'Synthetic test organization'})]);
  const contractor = (await db.query(`INSERT INTO "Contractor" ("ContractorName") VALUES ('Fictional contractor - test only') RETURNING "ContractorID"`)).rows[0].ContractorID;
  const account = crypto.randomUUID();
  await db.query(`INSERT INTO "PracticeAccount" ("AccountID","ContractorID","Email","PasswordHash","CompanyName","RegionID","VerifiedAt","Decision") VALUES ($1,$2,$3,'not-a-login-hash','Fictional contractor - test only',$4,clock_timestamp(),'Approved')`,[account,contractor,id+'@fictional.test',region]);
  const bid = (await db.query(`INSERT INTO "Bid" ("TenderID","ContractorID","FinancialBidAmount","TechnicalStatus","Rank") VALUES ($1,$2,1000,'Qualified',1) RETURNING "BidID"`,[tender,contractor])).rows[0].BidID;
  await db.query(`INSERT INTO "PracticeSubmission" ("SubmissionID","BidID","AccountID","PublicationID","Version","IdempotencyKey","RequestHash","AcceptedAt","ReceiptID","Manifest") VALUES ($1,$2,$3,$4,1,$5,'synthetic-fixture',clock_timestamp()-interval '3 days',$6,'[]')`,[crypto.randomUUID(),bid,account,id,id,crypto.randomUUID()]);
  await db.query(`INSERT INTO "TenderEvaluation" ("TenderID","Methodology","Ranking","SelectedBidID","IdentifiedBy") VALUES ($1,'L1_LOWEST_BID',$2,$3,$4)`,[tender,JSON.stringify([{BidID:bid,Rank:1}]),bid,officer.UserID]);
  return { id, estimate, tender, director, officer, engineer, users };
}
module.exports = { actors, createFixture, guard };
