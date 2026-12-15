// Preloaded only by the isolated regression runner. Production never imports it.
const database = new URL(process.env.DATABASE_URL).pathname.slice(1);
if (!/^(?:hmwssb_reports_test_\d+_\d+|hmwssb_procurement_lab_test_\d+)$/.test(database) || database !== process.env.HMWSSB_ISOLATED_TEST_DB) throw new Error('Test mail interception requires the isolated database');
require('../utils/mailer').sendMail = async mail => Boolean(mail.to);
