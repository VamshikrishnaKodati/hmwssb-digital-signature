const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const { Client } = require('pg');

const root = path.resolve(__dirname, '../..');
const source = new URL(process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/hmwssb');
const lab = process.argv.includes('--procurement-lab');
const productionPreview = process.argv.includes('--browser-production');
const apiPort=productionPreview?5004:5002;
const frontendPort=productionPreview?5177:5175;
const testName = lab ? `hmwssb_procurement_lab_test_${Date.now()}` : `hmwssb_reports_test_${process.pid}_${Date.now()}`;
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'hmwssb-reports-regression-'));
const clone = path.join(temp, 'server');
const artifacts = path.join(root, lab ? 'artifacts/procurement-lab' : 'artifacts/reports-analytics');
fs.mkdirSync(artifacts, { recursive: true });
const redact = text => text.replace(/(\[OTP\]\[DEV\][^\n]*?:\s*)\d{6}/g, '$1[redacted]').replace(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, '[test-session]');

function run(command, args, options, logfile) {
  const child = spawn(command, args, { windowsHide: true, ...options, stdio: ['ignore','pipe','pipe'] });
  let output = '';
  child.stdout.on('data', data => { output += data; });
  child.stderr.on('data', data => { output += data; });
  child.done = new Promise((resolve, reject) => {
    child.once('error', reject);
    child.once('close', code => {
      const clean = redact(output);
      if (logfile) fs.writeFileSync(path.join(artifacts, logfile), clean);
      resolve({ code, output: clean });
    });
  });
  return child;
}
async function ready(url) {
  for (let i = 0; i < 100; i++) {
    try { if ((await fetch(url)).ok) return; } catch {}
    await new Promise(resolve => setTimeout(resolve, 200));
  }
  throw new Error('Isolated test service did not start');
}

(async () => {
  const admin = new Client({ connectionString: source.href });
  let created = false;
  let backend;
  let frontend;
  const evidence = { database: testName, isolated: true, externalEmail: false, results: {} };
  try {
    await admin.connect();
    await admin.query(`CREATE DATABASE "${testName}"`);
    created = true;
    const pgEnv = { ...process.env, PGHOST: source.hostname, PGPORT: source.port || '5432', PGUSER: decodeURIComponent(source.username), PGPASSWORD: decodeURIComponent(source.password), PGDATABASE: source.pathname.slice(1) };
    const bin = ['18','17'].map(version => `C:/Program Files/PostgreSQL/${version}/bin`).find(dir => fs.existsSync(path.join(dir, 'pg_dump.exe')));
    if (!bin) throw new Error('PostgreSQL client tools are required for isolated regression');
    const dump = spawn(path.join(bin, 'pg_dump.exe'), ['--no-owner','--no-privileges','--format=plain'], { env: pgEnv, windowsHide: true, stdio:['ignore','pipe','ignore'] });
    const restore = spawn(path.join(bin, 'psql.exe'), ['-X','-v','ON_ERROR_STOP=1'], { env: { ...pgEnv, PGDATABASE:testName }, windowsHide:true, stdio:['pipe','ignore','ignore'] });
    const dumpDone = once(dump, 'close');
    const restoreDone = once(restore, 'close');
    dump.stdout.pipe(restore.stdin);
    const [[dumpCode],[restoreCode]] = await Promise.all([dumpDone, restoreDone]);
    if (dumpCode || restoreCode) throw new Error('Isolated database copy failed');
    console.log('Created an isolated database copy; live business records remain untouched');
    fs.cpSync(path.join(root, 'server'), clone, { recursive:true, filter: filename => !['node_modules','uploads','keys','.env'].includes(path.basename(filename)) });
    fs.symlinkSync(path.join(root, 'server/node_modules'), path.join(clone, 'node_modules'), 'junction');
    fs.mkdirSync(path.join(temp,'client'), { recursive:true });
    fs.symlinkSync(path.join(root, 'client/public'), path.join(temp, 'client/public'), 'junction');
    fs.symlinkSync(path.join(root, 'client/src'), path.join(temp, 'client/src'), 'junction');
    fs.copyFileSync(path.join(root, 'client/package.json'), path.join(temp, 'client/package.json'));
    const target = new URL(source.href); target.pathname = '/' + testName;
    if (lab) {
      const migrationClient = new Client({connectionString:target.href});
      await migrationClient.connect();
      try {
        for(const filename of ['055_procurement_lab.sql','056_practice_evidence_immutability.sql'])
          await migrationClient.query(fs.readFileSync(path.join(root,'db/migrations',filename),'utf8'));
        await migrationClient.query('INSERT INTO "PracticeEnvironment" ("ID","Mode") VALUES (1,\'SYNTHETIC_ONLY\')');
      } finally { await migrationClient.end(); }
    }
    const env = { ...process.env, DATABASE_URL:target.href, HMWSSB_ISOLATED_TEST_DB:testName, HMWSSB_JOURNEY_EVIDENCE_DIR:path.join(root,'artifacts/workflow-acceptance'), NODE_ENV:'test', JWT_SECRET:'hmwssb-jwt-secret-key-2024', TEMP:temp, TMP:temp, SMTP_HOST:'', SMTP_USER:'', SMTP_PASS:'', PORT:'5002', CORS_ORIGINS:'http://localhost:5175' };
    if(productionPreview)Object.assign(env,{PORT:String(apiPort),CORS_ORIGINS:`http://localhost:${frontendPort}`,PREVIEW_PORT:String(frontendPort)});
    if (lab) Object.assign(env,{PROCUREMENT_LAB_ENABLED:'true',PROCUREMENT_LAB_ORIGINS:'http://localhost:5175',PROCUREMENT_LAB_MAILBOX:path.join(temp,'mailbox')});
    const preload = path.join(clone, 'tests/isolated-mailer.cjs');
    const requestedFiles = process.argv.filter(flag=>flag.startsWith('--test-file=')).map(flag=>flag.slice('--test-file='.length));
    const files = fs.readdirSync(path.join(clone,'tests')).filter(file => file.endsWith('.test.js') && (!requestedFiles.length || requestedFiles.includes(file))).map(file => path.join('tests',file));
    if (requestedFiles.length && files.length !== requestedFiles.length) throw new Error('Unknown requested backend test file');
    if (!productionPreview && !process.argv.includes('--browser-only') && !process.argv.some(flag => ['--browser-dashboards','--browser-tenders','--browser-practice','--browser-login'].includes(flag))) {
      const backendTests = run(process.execPath, ['--require',preload,'--test','--test-concurrency=1',...files], { cwd:clone,env }, requestedFiles.length ? 'backend-targeted.log' : 'backend-full.log');
      console.log(`Running ${files.length} backend test files with intercepted email and isolated uploads`);
      const backendResult = await backendTests.done;
      evidence.results.backend = { exitCode:backendResult.code, summary:backendResult.output.split('\n').filter(line=>/^[ℹ#]\s*(tests|pass|fail|cancelled|skipped|duration_ms)\b/.test(line)).slice(-8) };
      console.log(JSON.stringify(evidence.results.backend));
    }
    if (!process.argv.includes('--backend-only')) {
      backend = run(process.execPath, ['--require',preload,'server.js'], { cwd:clone,env }, 'isolated-server.log');
      await ready(`http://localhost:${apiPort}/api/health`);
      const browserEnv = { ...env, HMWSSB_E2E_FIXTURE_DIR:path.join(temp,'browser-fixtures'), PLAYWRIGHT_BASE_URL:'http://localhost:5175', REPORTS_TEST_URL:'http://localhost:5175' };
      if(productionPreview)Object.assign(browserEnv,{HMWSSB_PRODUCTION_PREVIEW:'true',PLAYWRIGHT_BASE_URL:`http://localhost:${frontendPort}`});
      if (lab) browserEnv.HMWSSB_E2E_SCREENSHOT_DIR=artifacts;
      if (lab) {
        const fixtureResult = await run(process.execPath,[path.join(clone,'tests/practice-contract-browser-fixtures.cjs')],{cwd:clone,env:browserEnv},'practice-browser-fixtures.log').done;
        if (fixtureResult.code) throw new Error('Practice browser fixture setup failed');
        const portalFixture=await run(process.execPath,['--require',preload,path.join(clone,'tests/practice-portal-browser-fixtures.cjs')],{cwd:clone,env:browserEnv},'practice-portal-fixtures.log').done;
        if(portalFixture.code)throw new Error('Public practice portal fixture setup failed');
      }
      if (!productionPreview && !process.argv.includes('--browser-dashboards') && !lab) {
        const fixtures = await run(process.execPath, [path.join(clone,'tests/browser-fixtures.cjs')], { cwd:clone,env:browserEnv }, 'browser-fixtures.log').done;
        if (fixtures.code) throw new Error('Browser fixture setup failed; see browser-fixtures.log');
      }
      frontend = productionPreview
        ? run(process.execPath,[path.join(root,'server/tests/production-preview.cjs')],{cwd:root,env},'production-preview.log')
        : run(process.execPath, [path.join(root,'client/node_modules/vite/bin/vite.js'),'--port','5175','--strictPort'], { cwd:path.join(root,'client'),env:{...env,VITE_API_TARGET:'http://localhost:5002',...(lab?{VITE_PROCUREMENT_LAB_ENABLED:'true'}:{})} }, 'isolated-vite.log');
      await ready(`http://localhost:${frontendPort}`);
      const browserFiles = process.argv.filter(flag=>flag.startsWith('--browser-file=')).map(flag=>'tests/e2e/'+flag.slice('--browser-file='.length));
      const selections = browserFiles.length ? browserFiles : process.argv.includes('--browser-login') ? ['tests/e2e/18-login-split.spec.js'] : process.argv.includes('--browser-dashboards') ? ['tests/e2e/06-dashboard-integrity.spec.js','tests/e2e/13-reports-access.spec.js'] : process.argv.includes('--browser-tenders') ? ['tests/e2e/02-tender-draft.spec.js','tests/e2e/03-tender-bid.spec.js','tests/e2e/10-award-pipeline.spec.js','tests/e2e/11-eval-award-negatives.spec.js'] : [];
      if(productionPreview) selections.push('tests/e2e/19-production-release.spec.js');
      if (lab && !process.argv.includes('--browser-login')) selections.push('tests/e2e/14-practice-contract.spec.js','tests/e2e/15-practice-portal.spec.js','tests/e2e/16-government-workspace.spec.js','tests/e2e/17-estimate-to-cheque.spec.js');
      const browserTests = run(process.execPath, [path.join(root,'node_modules/@playwright/test/cli.js'),'test',...selections,'--reporter=list','--output='+path.join(temp,'browser-results')], { cwd:root,env:browserEnv }, 'browser-full.log');
      console.log(`Running ${selections.length ? 'selected browser journeys' : 'the full browser suite'} against isolated backend and frontend services`);
      const browserResult = await browserTests.done;
      evidence.results.browser = { exitCode:browserResult.code, summary:browserResult.output.split('\n').filter(line=>/passed|failed|skipped/.test(line)).slice(-8) };
      console.log(JSON.stringify(evidence.results.browser));
    }
    process.exitCode = Object.values(evidence.results).some(result => result.exitCode) ? 1 : 0;
  } finally {
    if (frontend) { frontend.kill(); await frontend.done; }
    if (backend) { backend.kill(); await backend.done; }
    if (created) {
      if (!/^(?:hmwssb_reports_test_\d+_\d+|hmwssb_procurement_lab_test_\d+)$/.test(testName)) throw new Error('Refusing unsafe test database cleanup');
      await admin.query(`DROP DATABASE "${testName}" WITH (FORCE)`);
    }
    await admin.end();
    evidence.cleanedUp = true;
    fs.writeFileSync(path.join(artifacts, productionPreview ? 'production-browser-results.json' : process.argv.includes('--browser-login') ? 'login-browser-results.json' : process.argv.includes('--browser-practice') ? 'practice-browser-results.json' : process.argv.includes('--browser-dashboards') ? 'dashboard-regression-results.json' : process.argv.includes('--browser-tenders') ? 'tender-regression-results.json' : process.argv.some(flag=>flag.startsWith('--test-file=')) ? 'targeted-regression-results.json' : 'full-regression-results.json'), JSON.stringify(evidence,null,2));
    // Do not recurse through junctions into the user's dependencies or assets.
    for (const link of [path.join(clone,'node_modules'),path.join(temp,'client/public'),path.join(temp,'client/src')]) if (fs.existsSync(link)) fs.rmdirSync(link);
    const resolved = path.resolve(temp);
    if (!resolved.startsWith(path.resolve(os.tmpdir()) + path.sep) || !path.basename(resolved).startsWith('hmwssb-reports-regression-')) throw new Error('Refusing unsafe temporary directory cleanup');
    fs.rmSync(resolved, { recursive:true,force:true });
    console.log('Isolated database and temporary test files removed');
  }
})().catch(error => { console.error(redact(error.message)); process.exitCode = 1; });
