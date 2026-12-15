const { Client } = require('pg');
const c = new Client({ connectionString: 'postgresql://postgres:postgres@localhost:5432/hmwssb' });
c.connect().then(async () => {
  const r = await c.query('select "EstimateID", "NameOfWork", "Status", "CreatedDate", "CreatedBy" from "EstimateHeader" order by "CreatedDate"');
  console.table(r.rows);
  await c.end();
}).catch(e => { console.error(e.message); process.exit(1); });