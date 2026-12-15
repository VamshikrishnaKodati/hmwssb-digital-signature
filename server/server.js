require('dotenv').config();
require('./utils/runtimeConfig').assertProductionConfig();
const app = require('./app');
const { startSlaChecker,stopSlaChecker } = require('./jobs/sla-checker');
const db=require('./config/db');

const PORT = process.env.PORT || 5001;

const server=app.listen(PORT, () => {
  console.log(`HMWSSB server running on port ${PORT}`);
  startSlaChecker();
});
let stopping=false;
function shutdown(signal,failed=false){
  if(stopping)return;stopping=true;app.locals.draining=true;stopSlaChecker();
  console.log(`Server draining (${signal})`);
  const deadline=setTimeout(()=>{server.closeAllConnections();process.exit(1);},30000);deadline.unref();
  server.close(async()=>{await db.pool.end();clearTimeout(deadline);process.exit(failed?1:0);});
  server.closeIdleConnections();
}
process.on('SIGTERM',()=>shutdown('SIGTERM'));
process.on('SIGINT',()=>shutdown('SIGINT'));
process.on('unhandledRejection',()=>shutdown('unhandled rejection',true));
process.on('uncaughtException',()=>shutdown('uncaught exception',true));
server.on('error',()=>shutdown('listen error',true));
