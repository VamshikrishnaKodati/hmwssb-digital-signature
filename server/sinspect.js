const { Client } = require('pg');
const c = new Client({ connectionString: 'postgresql://postgres:postgres@localhost:5432/hmwssb' });
c.connect().then(async () => {
  const t = await c.query("select table_name from information_schema.tables where table_schema='public' and table_name ilike '%estimat%'");
  for (const r of t.rows) {
    const n = r.table_name;
    const cnt = await c.query(`select count(*)::int as c from "${n}"`);
    const sample = await c.query(`select * from "${n}" limit 3`);
    console.log('== ' + n + ' (' + cnt.rows[0].c + ' rows)');
    console.log(JSON.stringify(sample.rows, null, 1).slice(0, 2000));
  }
  await c.end();
}).catch(e => { console.error(e.message); process.exit(1); });