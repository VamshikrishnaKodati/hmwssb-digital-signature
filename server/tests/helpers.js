// Shared test helpers. Not a test file itself (does not match *.test.js).
async function resolveLocation(request, token) {
  const regions = (await request('GET', '/api/lookups/regions', null, token)).body;
  if (!regions || !regions.length) throw new Error('no regions seeded');
  const wards = (await request('GET', '/api/lookups/wards', null, token)).body;
  if (!wards || !wards.length) throw new Error('no wards seeded');
  return { RegionID: regions[0].RegionID, WardID: wards[0].WardID };
}

// Explicitly repair legacy positive fixtures whose hard-coded IDs no longer
// identify the claimed role. Deliberate forged-token tests do not call this helper.
async function persistedRoleTokens(tokens) {
  const jwt=require('jsonwebtoken'),{Client}=require('pg');
  const client=new Client({connectionString:process.env.DATABASE_URL||'postgresql://postgres:postgres@localhost:5432/hmwssb'});
  await client.connect();const result={};
  try {for(const [key,token] of Object.entries(tokens)){
    const decoded=jwt.decode(token);
    const user=(await client.query('SELECT "UserID","Username","Name","Designation" FROM "Users" WHERE "Designation"=$1 AND "IsActive"=TRUE ORDER BY "UserID" LIMIT 1',[decoded.Designation])).rows[0];
    result[key]=user?jwt.sign(user,process.env.JWT_SECRET||'hmwssb-jwt-secret-key-2024',{expiresIn:'1h'}):token;
  }}finally{await client.end();}return result;
}

module.exports = { resolveLocation,persistedRoleTokens };
