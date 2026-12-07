const { Client } = require('pg');
const c = new Client({ connectionString: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/hmwssb' });
(async () => {
  try {
    await c.connect();
    const r = await c.query('SELECT "BillID","EstimateID","Status","CurrentStep","CurrentOwner","SubmittedBy","BillNo" FROM "Billing" ORDER BY "BillID" DESC LIMIT 20');
    console.log('BILLS:');
    console.log(JSON.stringify(r.rows, null, 1));
    const u = await c.query('SELECT "UserID","Username","Name","Designation" FROM "Users" ORDER BY "UserID"');
    console.log('USERS:');
    console.log(JSON.stringify(u.rows, null, 1));
  } catch (e) { console.error(e.message); }
  await c.end();
})();