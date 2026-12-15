const db = require('../config/db');
const { startSla, stopSla } = require('../utils/sla');
const { checkPermission } = require('../middleware/rbac');

const VALID_TRANSITIONS = {
  Inward: 'Verification',
  Verification: 'Recommended',
  Recommended: 'Approved',
  Approved: 'ChequeIssued',
};

const ROLE_ACTIONS = {
  FinanceClerk: ['Inward', 'Verification'],
  FinanceManager: ['Recommended'],
  FinanceHead: ['Approved', 'ChequeIssued'],
};

function canAct(designation, currentStatus) {
  const actions = ROLE_ACTIONS[designation];
  if (!actions) return false;
  return actions.includes(currentStatus);
}

async function financeAuditLog(estimateId, userId, action, remarks, client = db) {
  if (!estimateId) return;
  await client.query(
    `INSERT INTO "AuditLog" ("EstimateID","UserID","Action","Remarks")
     VALUES ($1,$2,$3,$4)`,
    [estimateId, userId, action, remarks]
  );
}

async function financeNotify(estimateId, toUserId, type, message) {
  try {
    await db.query(
      `INSERT INTO "Notification" ("EstimateID","ToUserID","Type","Message")
       VALUES ($1,$2,$3,$4)`,
      [estimateId, toUserId, type, message]
    );
  } catch (_) {}
}

async function financeWorkflowLog(estimateId, fromUserId, toUserId, action, version, remarks, client = db) {
  await client.query(
    `INSERT INTO "Workflow" ("EstimateID","FromUserID","ToUserID","Action","Version","OTPVerified","Remarks")
     VALUES ($1,$2,$3,$4,$5,FALSE,$6)`,
    [estimateId, fromUserId, toUserId, action, version || 1, remarks]
  );
}

exports.listFinance = async (req, res, next) => {
  try {
    const { status, billId, estimateId } = req.query;
    const statuses = status ? status.split(',').map(s => s.trim()).filter(Boolean) : null;
    const params = [];
    let where = '';
    if (statuses && statuses.length) {
      params.push(statuses);
      where = ` WHERE fw."Status" = ANY($${params.length})`;
    }
    if (billId) {
      params.push(parseInt(billId, 10));
      where += where ? ` AND fw."BillID" = $${params.length}` : ` WHERE fw."BillID" = $${params.length}`;
    }
    if (estimateId) {
      params.push(parseInt(estimateId, 10));
      where += where ? ` AND fw."EstimateID" = $${params.length}` : ` WHERE fw."EstimateID" = $${params.length}`;
    }
    const result = await db.query(
      `SELECT fw.*,
              b."BillNo", b."BillType", b."NetAmount" as "BillNetAmount",
              eh."EstimateNo", eh."NameOfWork",
              rcv."Name" as "ReceivedByName",
              vrf."Name" as "VerifiedByName",
              rec."Name" as "RecommendedByName",
              appr."Name" as "ApprovedByName"
       FROM "FinanceWorkflow" fw
       JOIN "Billing" b ON b."BillID" = fw."BillID"
       JOIN "EstimateHeader" eh ON eh."EstimateID" = fw."EstimateID"
       LEFT JOIN "Users" rcv ON rcv."UserID" = fw."ReceivedBy"
       LEFT JOIN "Users" vrf ON vrf."UserID" = fw."VerifiedBy"
       LEFT JOIN "Users" rec ON rec."UserID" = fw."RecommendedBy"
       LEFT JOIN "Users" appr ON appr."UserID" = fw."ApprovedBy"
       ${where}
       ORDER BY fw."FinanceID" DESC`,
      params
    );
    res.json(result.rows);
  } catch (err) { next(err); }
};

exports.getFinanceQueue = async (req, res, next) => {
  try {
    const userId = req.user.UserID;
    const designation = req.user.Designation;

    let statuses;
    if (designation === 'FinanceClerk') {
      statuses = ['Inward', 'Verification'];
    } else if (designation === 'FinanceManager') {
      statuses = ['Verification', 'Recommended'];
    } else if (designation === 'FinanceHead') {
      statuses = ['Recommended', 'Approved'];
    } else {
      return res.json([]);
    }

    const result = await db.query(
      `SELECT fw.*,
              b."BillNo", b."BillType", b."NetAmount" as "BillNetAmount",
              eh."EstimateNo", eh."NameOfWork",
              rcv."Name" as "ReceivedByName",
              vrf."Name" as "VerifiedByName",
              rec."Name" as "RecommendedByName"
       FROM "FinanceWorkflow" fw
       JOIN "Billing" b ON b."BillID" = fw."BillID"
       JOIN "EstimateHeader" eh ON eh."EstimateID" = fw."EstimateID"
       LEFT JOIN "Users" rcv ON rcv."UserID" = fw."ReceivedBy"
       LEFT JOIN "Users" vrf ON vrf."UserID" = fw."VerifiedBy"
       LEFT JOIN "Users" rec ON rec."UserID" = fw."RecommendedBy"
       WHERE fw."Status" = ANY($1)
       ORDER BY fw."CreatedDate" ASC`,
      [statuses]
    );

    // Bills waiting for inward (forwarded by GM) belong to the clerk's desk
    // even though they have no FinanceWorkflow row yet.
    if (designation === 'FinanceClerk') {
      const awaiting = (await db.query(
        `SELECT b."BillID", b."NetAmount", b."BillNo", b."BillType", b."EstimateID",
                eh."EstimateNo", eh."NameOfWork"
         FROM "Billing" b
         JOIN "EstimateHeader" eh ON eh."EstimateID" = b."EstimateID"
         LEFT JOIN "FinanceWorkflow" fw ON fw."BillID" = b."BillID"
         WHERE b."Status" = 'SubmittedToFinance' AND fw."FinanceID" IS NULL
         ORDER BY b."BillID" ASC`
      )).rows;
      const awaitingRows = awaiting.map(a => ({
        FinanceID: null, BillID: a.BillID, EstimateID: a.EstimateID,
        BillNo: a.BillNo, BillType: a.BillType, BillNetAmount: a.NetAmount, Amount: a.NetAmount,
        EstimateNo: a.EstimateNo, NameOfWork: a.NameOfWork,
        Status: 'SubmittedToFinance', ReceivedByName: null, VerifiedByName: null, RecommendedByName: null,
      }));
      result.rows = [...awaitingRows, ...result.rows];
    }
    res.json(result.rows);
  } catch (err) { next(err); }
};

exports.listAwaitingInward = async (req, res, next) => {
  try {
    if (!['FinanceClerk', 'FinanceManager', 'FinanceHead'].includes(req.user.Designation))
      return res.json([]);
    const rows = (await db.query(
      `SELECT b."BillID", b."BillNo", b."BillType", b."BillAmount", b."GST", b."NetAmount",
              b."Status" as "BillingStatus", b."SubmissionDate",
              eh."EstimateID", eh."EstimateNo", eh."NameOfWork",
              u."Name" as "SubmittedByName"
       FROM "Billing" b
       JOIN "EstimateHeader" eh ON eh."EstimateID" = b."EstimateID"
       LEFT JOIN "FinanceWorkflow" fw ON fw."BillID" = b."BillID"
       LEFT JOIN "Users" u ON u."UserID" = b."SubmittedBy"
       WHERE b."Status" = 'SubmittedToFinance' AND fw."FinanceID" IS NULL
       ORDER BY b."BillID" ASC`
    )).rows;
    res.json(rows);
  } catch (err) { next(err); }
};


function fail(status,message) {throw Object.assign(new Error(message),{status});}

// Reply only after the locked state, payment, audit and SLA updates commit.
function financeAction(action,status=200) {
  return async(req,res,next)=>{
    const client=await db.getClient().catch(next);if(!client)return;
    try{await client.query('BEGIN');const result=await action(req,client);await client.query('COMMIT');res.status(status).json(result);}
    catch(error){await client.query('ROLLBACK');if(error.status)res.status(error.status).json({error:error.message});else next(error);}
    finally{client.release();}
  };
}
async function lockedFinance(client,id) {
  if(!Number.isSafeInteger(Number(id))||Number(id)<1)fail(400,'Invalid finance record');
  const f=(await client.query(`SELECT * FROM "FinanceWorkflow" WHERE "FinanceID"=$1 FOR UPDATE`,[id])).rows[0];
  if(!f)fail(404,'Finance record not found');return f;
}
async function changeSla(client,id,stage) {
  await stopSla(id,'FinanceWorkflow','actioned',client);
  if(stage)await startSla('Finance',stage,id,'FinanceWorkflow',false,client);
}

exports.createInward=financeAction(async(req,client)=>{
  if(req.user.Designation!=='FinanceClerk')fail(403,'Only FinanceClerk can create inward records');
  const {BillID,InwardNumber,Remarks}=req.body;
  if(!Number.isSafeInteger(Number(BillID))||Number(BillID)<1)fail(400,'A valid BillID is required');
  const b=(await client.query(`SELECT * FROM "Billing" WHERE "BillID"=$1 FOR UPDATE`,[BillID])).rows[0];
  if(!b)fail(404,'Bill not found');
  if(b.Status!=='SubmittedToFinance')fail(400,'Bill must be forwarded by GM (With Finance) before inward. Current status: '+b.Status);
  if((await client.query(`SELECT 1 FROM "FinanceWorkflow" WHERE "BillID"=$1`,[BillID])).rows.length)fail(409,'Finance record already exists for this bill');
  const f=(await client.query(`INSERT INTO "FinanceWorkflow" ("BillID","EstimateID","InwardNumber","InwardDate","ReceivedBy","Amount","Status","CurrentOwner","Remarks") VALUES ($1,$2,$3,now(),$4,$5,'Inward',$4,$6) RETURNING *`,[BillID,b.EstimateID,InwardNumber||null,req.user.UserID,b.NetAmount,Remarks||null])).rows[0];
  await financeAuditLog(f.EstimateID,req.user.UserID,'FinanceInward','Finance inward created for bill '+(b.BillNo||BillID)+'. Inward: '+(InwardNumber||'N/A')+'.',client);
  await financeWorkflowLog(f.EstimateID,req.user.UserID,req.user.UserID,'FinanceInward',1,'Bill inwarded by Finance Clerk. Inward: '+(InwardNumber||'N/A'),client);
  await startSla('Finance','Inward',f.FinanceID,'FinanceWorkflow',false,client);return f;
},201);

exports.verifyFinance=financeAction(async(req,client)=>{
  const designation=req.user.Designation;
  if(!['FinanceClerk','FinanceManager'].includes(designation))fail(403,'Only FinanceClerk or FinanceManager can verify');
  const f=await lockedFinance(client,req.params.id);
  if(f.Status!=='Inward')fail(409,'Cannot verify. Current status: '+f.Status);
  // Preserve the existing stage-role rule; FinanceManager verification needs a policy decision.
  if(!canAct(designation,f.Status))fail(403,designation+' cannot verify at this stage');
  const row=(await client.query(`UPDATE "FinanceWorkflow" SET "VerifiedBy"=$1,"VerifiedDate"=now(),"Status"='Verification',"UpdatedDate"=now(),"Remarks"=COALESCE($2,"Remarks") WHERE "FinanceID"=$3 RETURNING *`,[req.user.UserID,req.body.Remarks||null,f.FinanceID])).rows[0];
  await financeAuditLog(f.EstimateID,req.user.UserID,'FinanceVerified','Bill verified by '+designation+' ('+req.user.Name+'). Status: Inward to Verification.',client);
  await changeSla(client,f.FinanceID,'Verification');return row;
});

exports.recommendFinance=financeAction(async(req,client)=>{
  if(req.user.Designation!=='FinanceManager')fail(403,'Only FinanceManager can recommend');
  const f=await lockedFinance(client,req.params.id);
  if(f.Status!=='Verification')fail(409,'Cannot recommend. Current status: '+f.Status+'. Bill must be verified first.');
  const head=(await client.query(`SELECT "UserID" FROM "Users" WHERE "Designation"='FinanceHead' AND "IsActive"=TRUE ORDER BY "UserID" LIMIT 1`)).rows[0];
  if(!head)fail(400,'No active FinanceHead user found in system');
  const row=(await client.query(`UPDATE "FinanceWorkflow" SET "RecommendedBy"=$1,"RecommendedDate"=now(),"Status"='Recommended',"CurrentOwner"=$2,"UpdatedDate"=now(),"Remarks"=COALESCE($3,"Remarks") WHERE "FinanceID"=$4 RETURNING *`,[req.user.UserID,head.UserID,req.body.Remarks||null,f.FinanceID])).rows[0];
  await financeAuditLog(f.EstimateID,req.user.UserID,'FinanceRecommended','Bill recommended by FinanceManager ('+req.user.Name+'). Forwarded to FinanceHead.',client);
  await financeWorkflowLog(f.EstimateID,req.user.UserID,head.UserID,'FinanceRecommended',1,'Finance recommended. Forwarded to FinanceHead for approval.',client);
  await changeSla(client,f.FinanceID,'Recommended');
  await client.query(`INSERT INTO "Notification" ("EstimateID","ToUserID","Type","Message") VALUES ($1,$2,'FinanceRecommended',$3)`,[f.EstimateID,head.UserID,'Bill '+f.BillID+' recommended by Finance Manager. Awaiting your approval.']);return row;
});

exports.approveFinance=financeAction(async(req,client)=>{
  if(!req.user.Permissions?.includes('finance.approve'))fail(403,'You do not have permission to approve finance');
  const f=await lockedFinance(client,req.params.id);
  if(f.Status!=='Recommended')fail(409,'Cannot approve. Current status: '+f.Status+'. Bill must be recommended first.');
  const row=(await client.query(`UPDATE "FinanceWorkflow" SET "ApprovedBy"=$1,"ApprovedDate"=now(),"Status"='Approved',"CurrentOwner"=$1,"UpdatedDate"=now(),"Remarks"=COALESCE($2,"Remarks") WHERE "FinanceID"=$3 RETURNING *`,[req.user.UserID,req.body.Remarks||null,f.FinanceID])).rows[0];
  await financeAuditLog(f.EstimateID,req.user.UserID,'FinanceApproved','Bill approved by FinanceHead ('+req.user.Name+'). Ready for cheque issuance.',client);
  await financeWorkflowLog(f.EstimateID,req.user.UserID,req.user.UserID,'FinanceApproved',1,'Finance approved by FinanceHead. Ready for cheque issuance.',client);
  await changeSla(client,f.FinanceID,'Approved');return row;
});

exports.issueCheque=financeAction(async(req,client)=>{
  if(!req.user.Permissions?.includes('finance.cheque'))fail(403,'You do not have permission to issue cheque');
  const {ChequeDate,Remarks}=req.body;
  const number=typeof req.body.ChequeNumber==='string'?req.body.ChequeNumber.trim():'';
  if(!number||number.length>100||/[\x00-\x1f]/.test(number))fail(400,'A valid ChequeNumber is required (maximum 100 characters)');
  if(ChequeDate&&(!/^\d{4}-\d{2}-\d{2}$/.test(ChequeDate)||!Number.isFinite(Date.parse(ChequeDate))||new Date(ChequeDate).toISOString().slice(0,10)!==ChequeDate))fail(400,'ChequeDate must be a valid calendar date (YYYY-MM-DD)');
  const f=await lockedFinance(client,req.params.id);
  if(f.Status!=='Approved')fail(409,'Cannot issue cheque. Current status: '+f.Status+'. Bill must be approved first.');
  const row=(await client.query(`UPDATE "FinanceWorkflow" SET "ChequeNumber"=$1,"ChequeDate"=COALESCE($2::date,(CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Kolkata')::date),"Status"='ChequeIssued',"UpdatedDate"=now(),"Remarks"=COALESCE($3,"Remarks") WHERE "FinanceID"=$4 RETURNING *`,[number,ChequeDate||null,Remarks||null,f.FinanceID])).rows[0];
  await client.query(`INSERT INTO "BillingPayments" ("BillID","PaymentAmount","PaymentDate","PaymentMode","TransactionRef","Remarks") VALUES ($1,$2,now(),'Cheque',$3,$4)`,[f.BillID,f.Amount,number,'Cheque '+number+' issued via Finance workflow']);
  await client.query(`UPDATE "Billing" SET "Status"='Paid',"CurrentStep"='Paid',"ApprovedAmount"="NetAmount" WHERE "BillID"=$1`,[f.BillID]);
  await financeAuditLog(f.EstimateID,req.user.UserID,'ChequeIssued','Cheque '+number+' issued by FinanceHead ('+req.user.Name+'). Amount: '+f.Amount+'. Bill marked as Paid.',client);
  await financeWorkflowLog(f.EstimateID,req.user.UserID,req.user.UserID,'ChequeIssued',1,'Cheque '+number+' issued. Finance workflow complete.',client);
  await changeSla(client,f.FinanceID);return row;
});
