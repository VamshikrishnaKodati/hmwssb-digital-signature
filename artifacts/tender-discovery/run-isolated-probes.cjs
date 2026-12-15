const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
require("C:\\Users\\vamsh\\hmwssb-digital-signature\\server\\node_modules\\dotenv").config({path:"C:\\Users\\vamsh\\hmwssb-digital-signature\\server\\.env"});
const { Client } = require("C:\\Users\\vamsh\\hmwssb-digital-signature\\server\\node_modules\\pg");

const root = "C:\\Users\\vamsh\\hmwssb-digital-signature";
const source = new URL(process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/hmwssb');
const testName = `hmwssb_reports_test_${process.pid}_${Date.now()}`;
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'hmwssb-reports-regression-'));
const clone = path.join(temp, 'server');
const artifacts = path.join(root, 'artifacts/tender-discovery/runtime/probes');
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
    const env = { ...process.env, DATABASE_URL:target.href, HMWSSB_ISOLATED_TEST_DB:testName, NODE_ENV:'test', JWT_SECRET:'hmwssb-jwt-secret-key-2024', TEMP:temp, TMP:temp, SMTP_HOST:'', SMTP_USER:'', SMTP_PASS:'', PORT:'5002', CORS_ORIGINS:'http://localhost:5175' };
    const preload = path.join(clone, 'tests/isolated-mailer.cjs');
    env.HMWSSB_DISCOVERY_OUTPUT = "C:\\Users\\vamsh\\hmwssb-digital-signature\\artifacts\\tender-discovery";
    fs.copyFileSync("C:\\Users\\vamsh\\hmwssb-digital-signature\\artifacts\\tender-discovery\\discovery-probes.test.cjs", path.join(clone,'tests/discovery-probes.test.js'));
    const requestedFiles = process.argv.filter(flag=>flag.startsWith('--test-file=')).map(flag=>flag.slice('--test-file='.length));
    const files = fs.readdirSync(path.join(clone,'tests')).filter(file => file.endsWith('.test.js') && (!requestedFiles.length || requestedFiles.includes(file))).map(file => path.join('tests',file));
    if (requestedFiles.length && files.length !== requestedFiles.length) throw new Error('Unknown requested backend test file');
    if (!process.argv.some(flag => ['--browser-dashboards','--browser-tenders','--browser-all'].includes(flag))) {
      const backendTests = run(process.execPath, ['--require',preload,'--test','--test-concurrency=1',...files], { cwd:clone,env }, requestedFiles.length ? 'backend-targeted.log' : 'backend-full.log');
      console.log(`Running ${files.length} backend test files with intercepted email and isolated uploads`);
      const backendResult = await backendTests.done;
      evidence.results.backend = { exitCode:backendResult.code, summary:backendResult.output.split('\n').filter(line=>/^[ℹ#]\s*(tests|pass|fail|cancelled|skipped|duration_ms)\b/.test(line)).slice(-8) };
      console.log(JSON.stringify(evidence.results.backend));
    }
    if (!process.argv.includes('--backend-only')) {
      backend = run(process.execPath, ['--require',preload,'server.js'], { cwd:clone,env }, 'isolated-server.log');
      await ready('http://localhost:5002/api/health');
      const browserEnv = { ...env, HMWSSB_E2E_FIXTURE_DIR:path.join(temp,'browser-fixtures'), PLAYWRIGHT_BASE_URL:'http://localhost:5175', REPORTS_TEST_URL:'http://localhost:5175' };
      if (!process.argv.includes('--browser-dashboards')) {
        const fixtures = await run(process.execPath, [path.join(clone,'tests/browser-fixtures.cjs')], { cwd:clone,env:browserEnv }, 'browser-fixtures.log').done;
        if (fixtures.code) throw new Error('Browser fixture setup failed; see browser-fixtures.log');
      }
      frontend = run(process.execPath, [path.join(root,'client/node_modules/vite/bin/vite.js'),'--port','5175','--strictPort'], { cwd:path.join(root,'client'),env:{...env,VITE_API_TARGET:'http://localhost:5002'} }, 'isolated-vite.log');
      await ready('http://localhost:5175');
      const selections = process.argv.includes('--browser-dashboards') ? ['tests/e2e/06-dashboard-integrity.spec.js','tests/e2e/13-reports-access.spec.js'] : process.argv.includes('--browser-tenders') ? ['tests/e2e/02-tender-draft.spec.js','tests/e2e/03-tender-bid.spec.js','tests/e2e/10-award-pipeline.spec.js','tests/e2e/11-eval-award-negatives.spec.js'] : [];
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
      if (!/^hmwssb_reports_test_\d+_\d+$/.test(testName)) throw new Error('Refusing unsafe test database cleanup');
      await admin.query(`DROP DATABASE "${testName}" WITH (FORCE)`);
    }
    await admin.end();
    evidence.cleanedUp = true;
    fs.writeFileSync(path.join(artifacts, process.argv.includes('--browser-dashboards') ? 'dashboard-regression-results.json' : process.argv.includes('--browser-tenders') ? 'tender-regression-results.json' : process.argv.some(flag=>flag.startsWith('--test-file=')) ? 'targeted-regression-results.json' : 'full-regression-results.json'), JSON.stringify(evidence,null,2));
    // Do not recurse through junctions into the user's dependencies or assets.
    for (const link of [path.join(clone,'node_modules'),path.join(temp,'client/public'),path.join(temp,'client/src')]) if (fs.existsSync(link)) fs.rmdirSync(link);
    const resolved = path.resolve(temp);
    if (!resolved.startsWith(path.resolve(os.tmpdir()) + path.sep) || !path.basename(resolved).startsWith('hmwssb-reports-regression-')) throw new Error('Refusing unsafe temporary directory cleanup');
    fs.rmSync(resolved, { recursive:true,force:true });
    console.log('Isolated database and temporary test files removed');
  }
})().catch(error => { console.error(redact(error.message)); process.exitCode = 1; });
