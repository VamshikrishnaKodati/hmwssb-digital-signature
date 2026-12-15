const { db, fail, publication, NOTICE } = require('./procurementLab');

// Public responses are allowlisted here; staff/bid records never enter this contract.
function publicDTO(p, now) {
  const { reference, title, category, organization, scope, eligibility, emd } = p.Snapshot;
  return {
    publicId:p.PublicationID, reference, title, category, organization, scope, eligibility, emd,
    serverTime:now, publishedVersion:p.Version, publishedAt:p.PublishedAt,
    submissionOpensAt:p.OpensAt, submissionClosesAt:p.ClosesAt,
    technicalOpensAt:p.TechnicalOpensAt, financialOpensAt:p.FinancialOpensAt,
    state:new Date(now)<new Date(p.OpensAt) ? 'upcoming' : new Date(now)<new Date(p.ClosesAt) && p.Status==='Published' ? 'open' : 'closed',
    trainingNotice:NOTICE,
  };
}

function listQuery(query) {
  const page=Number(query.page ?? 1), pageSize=20;
  if (!Number.isSafeInteger(page) || page<1 || !Number.isSafeInteger((page-1)*pageSize)) fail(400,'Invalid page');
  const search=String(query.search || '').trim();
  if (search.length>200) fail(400,'Search is too long');
  const state=query.state || '';
  if (!['','open','upcoming','closed'].includes(state)) fail(400,'Invalid state filter');
  return {page,pageSize,search,state};
}

async function listPublications(query, client=db) {
  const {page,pageSize,search,state}=listQuery(query);
  // One statement snapshot and one database time keep the total, page and window
  // classification consistent even when a submission window closes during the read.
  const {rows}=await client.query(`
    WITH read_clock AS MATERIALIZED (SELECT clock_timestamp() AS "Now"),
    matching AS MATERIALIZED (
      SELECT p.*,t."Status",c."Now" FROM "PracticePublication" p
      JOIN "Tender" t ON t."TenderID"=p."TenderID" CROSS JOIN read_clock c
      WHERE t."ProcurementChannel"='PRACTICE'
        AND (p."Snapshot"->>'title' ILIKE $1 OR p."Snapshot"->>'reference' ILIKE $1)
        AND ($2='' OR CASE WHEN c."Now"<p."OpensAt" THEN 'upcoming'
          WHEN c."Now"<p."ClosesAt" AND t."Status"='Published' THEN 'open' ELSE 'closed' END=$2)
    ), selected AS (SELECT * FROM matching ORDER BY "PublishedAt" DESC,"PublicationID" LIMIT $3 OFFSET $4)
    SELECT totals.total,selected.* FROM (SELECT COUNT(*) AS total FROM matching) totals
    LEFT JOIN selected ON TRUE ORDER BY selected."PublishedAt" DESC,selected."PublicationID"`,
  [`%${search}%`,state,pageSize,(page-1)*pageSize]);
  return {items:rows.filter(p=>p.PublicationID).map(p=>publicDTO(p,p.Now)),page,pageSize,total:Number(rows[0].total)};
}

async function getPublicPublication(id, client=db) {
  const p=await publication(client,id);
  const now=(await client.query('SELECT clock_timestamp() AS now')).rows[0].now;
  const documents=(await client.query('SELECT "DocumentID" AS id,"Kind" AS kind,"Sha256" AS sha256 FROM "PracticePublicationDocument" WHERE "PublicationID"=$1 ORDER BY "Kind"',[p.PublicationID])).rows;
  return {...publicDTO(p,now),documents};
}

module.exports={publicDTO,listQuery,listPublications,getPublicPublication};
