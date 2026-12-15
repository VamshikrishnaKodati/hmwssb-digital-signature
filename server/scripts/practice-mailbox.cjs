const fs=require('node:fs');
const path=require('node:path');
const {configure}=require('./procurement-lab-env.cjs');
configure();
const dir=process.env.PROCUREMENT_LAB_MAILBOX;
const address=process.argv[2]?.trim().toLowerCase();
if(!address||!/@[^\s]+\.(test|example)$/.test(address)){
  console.error('Usage: npm.cmd run mailbox:lab -- fictional-address@practice.test');process.exitCode=1;
}else{
  const messages=fs.existsSync(dir)?fs.readdirSync(dir).map(f=>JSON.parse(fs.readFileSync(path.join(dir,f),'utf8'))).filter(m=>m.to===address):[];
  if(!messages.length){console.log('No local test message for this fictional address.');process.exitCode=1;}
  else for(const m of messages)console.log(m.purpose+'\n'+m.url);
}
