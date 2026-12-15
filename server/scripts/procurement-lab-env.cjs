const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');
require('dotenv').config({path:path.resolve(__dirname,'../.env')});

function configure() {
  const database = new URL(process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/hmwssb');
  const sourceDatabase=database.href;
  database.pathname = '/hmwssb_procurement_lab';
  const temp = path.join(os.tmpdir(),'hmwssb-procurement-lab');
  Object.assign(process.env, {
    DATABASE_URL:database.href, PROCUREMENT_LAB_ENABLED:'true', NODE_ENV:'development',
    PROCUREMENT_LAB_ORIGINS:'http://localhost:5176,http://127.0.0.1:5176',
    PROCUREMENT_LAB_PUBLIC_URL:'http://localhost:5176',
    PROCUREMENT_LAB_MAILBOX:path.join(temp,'mailbox'),
    CORS_ORIGINS:'http://localhost:5176,http://127.0.0.1:5176',
    SMTP_HOST:'',SMTP_USER:'',SMTP_PASS:'',
    // Public local training fixture only; never changes an existing WMS account.
    SEED_ADMIN_PASSWORD:'password123', JWT_SECRET:crypto.randomBytes(48).toString('hex'),
    TEMP:temp,TMP:temp,
  });
  return {database,temp,sourceDatabase};
}
async function guard(client) {
  const result = await client.query('SELECT current_database() AS name,"Mode" FROM "PracticeEnvironment" WHERE "ID"=1');
  if(result.rows[0]?.name!=='hmwssb_procurement_lab'||result.rows[0]?.Mode!=='SYNTHETIC_ONLY') throw new Error('Separate synthetic-only practice database required');
}
function interceptMail() {
  require('../utils/mailer').sendMail = async mail => Boolean(mail.to && String(mail.to).split(',').every(address=>/\.(test|example)$/.test(address.trim())));
}
module.exports = {configure,guard,interceptMail};
