const fs=require('node:fs');
const path=require('node:path');
const {spawn}=require('node:child_process');
const {configure,guard,interceptMail}=require('./procurement-lab-env.cjs');
const {temp}=configure();
fs.mkdirSync(temp,{recursive:true});
const db=require('../config/db');
(async()=>{
  await guard(db);interceptMail();
  const app=require('../app');
  const server=await new Promise((resolve,reject)=>{
    const listener=app.listen(5003,'127.0.0.1',()=>{listener.removeListener('error',reject);resolve(listener);});
    listener.once('error',reject);
  });
  console.log('Practice API: http://127.0.0.1:5003/api/health');
  const root=path.resolve(__dirname,'../..');
  const frontend=spawn(process.execPath,[path.join(root,'client/node_modules/vite/bin/vite.js'),'--host','127.0.0.1','--port','5176','--strictPort'],{cwd:path.join(root,'client'),env:{...process.env,VITE_API_TARGET:'http://127.0.0.1:5003',VITE_PROCUREMENT_LAB_ENABLED:'true'},stdio:'inherit',windowsHide:true});
  console.log('Practice contracts: http://localhost:5176/procurement-lab/contracts');
  let stopping=false;
  function stop(){if(stopping)return;stopping=true;frontend.kill();server.closeAllConnections();server.close(()=>db.pool.end());}
  process.on('SIGINT',stop);process.on('SIGTERM',stop);
  frontend.on('error',error=>{console.error(error.message);stop();process.exitCode=1;});
  frontend.on('exit',code=>{if(!stopping){stop();process.exitCode=code||0;}});
})().catch(error=>{console.error(error.message);process.exitCode=1;db.pool.end();});
