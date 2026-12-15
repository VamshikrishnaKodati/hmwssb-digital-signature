const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createRequire } = require('node:module');

// No live SMTP, credentials, database writes or workflow transitions in this suite.
function load(file, mocks = {}, env = {}, timers = {}) {
  const filename = path.resolve(__dirname, '..', file);
  const actualRequire = createRequire(filename);
  const module = { exports: {} };
  const context = {
    module, exports: module.exports, __dirname: path.dirname(filename), __filename: filename,
    require: name => Object.hasOwn(mocks, name) ? mocks[name] : actualRequire(name),
    process: { env: { NODE_ENV: 'test', ...env } },
    console: { log() {}, error() {} },
    setTimeout, clearTimeout, Buffer, ...timers,
  };
  vm.runInNewContext(fs.readFileSync(filename, 'utf8'), context, { filename });
  return module.exports;
}
const plain = value => JSON.parse(JSON.stringify(value));
const hashOtp = code => `test-hash:${code}`;
const challenge = { estimateId: 10, userId: 7, purpose: 'dgm_approve', code: '123456', mail: { to: 'officer@example.invalid', subject: 'Test OTP', text: 'Test-only message' } };

for (const failure of ['false', 'throw', 'missing-recipient']) {
  test(`Delivery ${failure}: remove only the failed challenge and allow retry`, async () => {
    const queries = [];
    const helper = load('utils/otpDelivery.js', {
      '../config/db': { query: async (...args) => { queries.push(args); return { rows: [] }; } },
      './mailer': { sendMail: async () => { if (failure === 'throw') throw new Error('transport failed'); return false; } },
      './otp': { hashOtp },
    });
    const result = await helper.deliverOtp({ ...challenge, mail: { ...challenge.mail, to: failure === 'missing-recipient' ? null : challenge.mail.to } });
    assert.equal(result.ok, false);
    assert.equal(result.status, failure === 'missing-recipient' ? 400 : 503);
    assert.equal(queries.length, 1);
    assert.match(queries[0][0], /"CodeHash" = \$4 AND "Verified" = FALSE/);
    assert.deepEqual(plain(queries[0][1]), [10, 7, 'dgm_approve', hashOtp('123456')]);
    assert.ok(!result.error.includes('123456'));
  });
}
test('Accepted delivery retains the challenge for verification', async () => {
  const helper = load('utils/otpDelivery.js', {
    '../config/db': { query: () => assert.fail('Must not delete a delivered challenge') },
    './mailer': { sendMail: async () => true }, './otp': { hashOtp },
  });
  assert.equal((await helper.deliverOtp(challenge)).ok, true);
});

function mailer(behavior, env = {}, timers = {}) {
  const calls = { closed: 0, sent: 0 };
  const module = load('utils/mailer.js', {
    nodemailer: { createTransport: options => {
      calls.options = options;
      return { sendMail: async mail => { calls.sent++; calls.mail = mail; return behavior(mail); }, close: () => { calls.closed++; } };
    } },
    '../config/db': {},
  }, { SMTP_HOST: 'smtp.example.invalid', SMTP_USER: 'test-user', SMTP_PASS: 'test-only', ...env }, timers);
  return { ...module, calls };
}
test('SMTP success means recipient accepted; transport is closed', async () => {
  const m = mailer(async () => ({ accepted: ['officer@example.invalid'] }));
  assert.equal(await m.sendMail(challenge.mail), true);
  assert.equal(m.calls.closed, 1);
  assert.equal(m.calls.options.dnsTimeout, 4000);
});
test('SMTP rejected recipient is not successful delivery', async () => {
  const m = mailer(async () => ({ accepted: [], rejected: ['officer@example.invalid'] }));
  assert.equal(await m.sendMail(challenge.mail), false);
  assert.equal(m.calls.closed, 1);
});
test('SMTP authentication error returns failure and closes transport', async () => {
  const m = mailer(async () => { throw Object.assign(new Error('Synthetic authentication failure'), { code: 'EAUTH' }); });
  assert.equal(await m.sendMail(challenge.mail), false);
  assert.equal(m.calls.closed, 1);
});
test('Missing SMTP setup does not claim success or invoke transport', async () => {
  const m = mailer(async () => assert.fail('No configured transport'), { SMTP_PASS: '' });
  assert.equal(await m.sendMail(challenge.mail), false);
  assert.equal(m.calls.sent, 0);
});
test('Missing email recipient is not delivered', async () => {
  const m = mailer(async () => assert.fail('No recipient'));
  assert.equal(await m.sendMail({ ...challenge.mail, to: null }), false);
});
test('Hung SMTP is bounded by the overall delivery timeout', async () => {
  let expire;
  const m = mailer(() => new Promise(() => {}), {}, { setTimeout: (callback, ms) => { assert.equal(ms, 15000); expire = callback; return 1; }, clearTimeout() {} });
  const pending = m.sendMail(challenge.mail);
  expire();
  assert.equal(await pending, false);
  assert.equal(m.calls.closed, 1);
});

const actions = [
  ['requestSubmitOtp', 'Manager', 'Draft', 'submission'],
  ['requestDgmApproveOtp', 'DGM', 'Submitted', 'dgm_approve'],
  ['requestSignatureOtp', 'GM', 'DGM_Approved', 'signature'],
  ['requestCgmSubmitOtp', 'CGM', 'GM_Recommended', 'cgm_submit'],
  ['requestDopApproveOtp', 'DOP', 'CGM_Submitted', 'dop_approve'],
  ['requestEdApproveOtp', 'ED', 'DOP_Approved', 'ed_approve'],
  ['requestMdFinalOtp', 'MD', 'ED_Approved', 'md_final'],
];
function controllerFixture(role, status, { deliver = true, cooldown = false, permitted = true, env = {}, registeredUser = { Email: 'registered@example.invalid' } } = {}) {
  const calls = { queries: [], deliveries: [], devLogs: [] };
  const db = { query: async (sql, params) => {
    calls.queries.push({ sql, params });
    if (sql.includes('FROM "EstimateHeader"')) return { rows: [{ EstimateID: 10, CurrentOwner: 7, Status: status, EstimateNo: 'TEST-OTP', NameOfWork: 'Test work' }] };
    if (sql.includes('COUNT(*)')) return { rows: [{ cnt: 1 }] };
    if (sql.includes('FROM "Users"')) return { rows: [{ ...registeredUser }] };
    if (sql.includes('SELECT "CreatedDate"') && cooldown) return { rows: [{ CreatedDate: new Date() }] };
    return { rows: [] };
  } };
  const controller = load('controllers/workflowController.js', {
    '../config/db': db, './estimateController': {},
    '../utils/otp': { generateOtp: () => '123456', hashOtp },
    '../utils/mailer': { sendMail: async () => true, maskEmail: email => email ? 'masked@example.invalid' : '', resolveEmail: load('utils/mailer.js', { '../config/db': db }).resolveEmail },
    '../utils/otpDelivery': {
      resolveOtpRecipient: load('utils/otpDelivery.js', { '../config/db': {}, './mailer': {}, './otp': {} }, env).resolveOtpRecipient,
      deliverOtp: async data => { calls.deliveries.push(data); return deliver ? { ok: true } : { ok: false, status: 503, error: 'Unable to deliver OTP email' }; },
    },
    '../utils/devOtpLog': { logOtp: (...args) => calls.devLogs.push(args) },
    '../middleware/rbac': { checkPermission: async () => permitted },
  }, env);
  const req = { params: { id: 10 }, user: { UserID: 7, Designation: role, Name: 'Test Officer' } };
  const res = { statusCode: 200, status(n) { this.statusCode = n; return this; }, json(body) { this.body = body; return this; } };
  return { calls, controller, req, res };
}
for (const [handler, role, status, purpose] of actions) {
  for (const deliver of [false, true]) test(`${role}: ${deliver ? 'accepted' : 'failed'} OTP email is reported accurately`, async () => {
    const f = controllerFixture(role, status, { deliver });
    await f.controller[handler](f.req, f.res, e => { throw e; });
    assert.equal(f.res.statusCode, deliver ? 200 : 503);
    assert.equal(f.calls.deliveries.length, 1);
    assert.equal(f.calls.deliveries[0].purpose, purpose);
    assert.equal(f.calls.devLogs.length, deliver ? 1 : 0);
    if (deliver) { assert.equal(f.res.body.expiresIn, 300); assert.equal(f.res.body.resendIn, 30); }
    else { assert.equal(f.res.body.sentTo, undefined); assert.match(f.res.body.error, /Unable to deliver/); }
    assert.ok(!JSON.stringify(f.res.body).includes('123456'));
    assert.ok(!f.calls.queries.some(q => /UPDATE|INSERT INTO "Workflow"/.test(q.sql)), 'OTP request must not advance the workflow');
  });
}
test('DGM permission guard still rejects before creating or sending OTP', async () => {
  const f = controllerFixture('DGM', 'Submitted', { permitted: false });
  await f.controller.requestDgmApproveOtp(f.req, f.res, e => { throw e; });
  assert.equal(f.res.statusCode, 403); assert.equal(f.calls.deliveries.length, 0);
  assert.ok(!f.calls.queries.some(q => q.sql.includes('INSERT')));
});
test('DGM resend cooldown is preserved', async () => {
  const f = controllerFixture('DGM', 'Submitted', { cooldown: true });
  await f.controller.requestDgmApproveOtp(f.req, f.res, e => { throw e; });
  assert.equal(f.res.statusCode, 429); assert.ok(f.res.body.resendIn > 0); assert.equal(f.calls.deliveries.length, 0);
});
for (const production of [false, true]) test(`DGM-created draft uses registered inbox in ${production ? 'production' : 'development'}`, async () => {
  const f = controllerFixture('DGM', 'Draft', { env: { NODE_ENV: production ? 'production' : 'development', MAIL_DEV_RECIPIENT: 'development@example.invalid' } });
  await f.controller.requestSubmitOtp(f.req, f.res, e => { throw e; });
  assert.equal(f.res.statusCode, 200);
  assert.equal(f.calls.deliveries[0].mail.to, 'registered@example.invalid');
});

for (const userId of [2, 12, 20]) {
  test(`Account ${userId} uses its registered inbox despite legacy development overrides`, () => {
    const helper = load('utils/otpDelivery.js', { '../config/db': {}, './mailer': {}, './otp': {} }, {
      MAIL_DEV_RECIPIENT: 'development@example.invalid', OTP_REGISTERED_EMAIL_USER_IDS: ' 2 ',
    });
    assert.equal(helper.resolveOtpRecipient('registered@example.invalid', userId), 'registered@example.invalid');
  });
}
test('Missing registered address never falls back to a different mailbox', () => {
  const helper = load('utils/otpDelivery.js', { '../config/db': {}, './mailer': {}, './otp': {} }, {
    MAIL_DEV_RECIPIENT: 'development@example.invalid', OTP_REGISTERED_EMAIL_USER_IDS: '2',
  });
  assert.equal(helper.resolveOtpRecipient(null, 2), null);
});
test('DGM forwarding uses the registered inbox with legacy settings present', async () => {
  const f = controllerFixture('DGM', 'Submitted', { env: {
    MAIL_DEV_RECIPIENT: 'development@example.invalid', OTP_REGISTERED_EMAIL_USER_IDS: '7',
  } });
  await f.controller.requestDgmApproveOtp(f.req, f.res, e => { throw e; });
  assert.equal(f.res.statusCode, 200);
  assert.equal(f.calls.deliveries[0].mail.to, 'registered@example.invalid');
});

for (const [handler, role, status] of actions) {
  test(`${role}: admin contact edit is returned by profile and used by the next OTP request`, async () => {
    const registeredUser = { UserID: 7, Designation: role, Email: 'old@example.invalid', MobileNumber: '9000000000' };
    const db = { query: async (sql, params) => {
      if (sql.startsWith('UPDATE "Users"')) {
        for (const match of sql.matchAll(/"(Email|MobileNumber)"=\$(\d+)/g)) {
          registeredUser[match[1]] = params[Number(match[2]) - 1];
        }
      }
      return { rows: [{ ...registeredUser }] };
    } };
    const admin = load('controllers/userController.js', { '../config/db': db });
    const res = () => ({ statusCode: 200, status(n) { this.statusCode = n; return this; }, json(body) { this.body = body; return this; } });
    const next = error => { throw error; };
    const updated = res();
    await admin.updateUser({ params: { id: 7 }, user: { UserID: 1, Designation: 'Administrator' }, body: {
      Email: 'updated@example.invalid', MobileNumber: '+919876543210',
    } }, updated, next);
    assert.equal(updated.statusCode, 200);
    assert.equal(updated.body.Email, 'updated@example.invalid');
    assert.equal(updated.body.MobileNumber, '+919876543210');

    const auth = load('controllers/authController.js', {
      '../config/db': db, '../middleware/auth': {},
      bcryptjs: { compare: async () => true },
      jsonwebtoken: { sign: () => 'synthetic-test-session' },
      '../middleware/rbac': { loadPermissions: async () => ({}) },
      '../utils/security': { checkLoginRateLimit: () => ({ allowed: true }), recordLoginAttempt() {}, auditLogin: async () => {} },
    });
    const login = res();
    await auth.login({ body: { username: 'test-officer', password: 'test-only' }, ip: '127.0.0.1' }, login, next);
    assert.equal(login.body.user.Email, updated.body.Email);
    assert.equal(login.body.user.MobileNumber, updated.body.MobileNumber);
    const profile = res();
    await auth.getProfile({ user: { UserID: 7 } }, profile, next);
    assert.equal(profile.body.Email, updated.body.Email);
    assert.equal(profile.body.MobileNumber, updated.body.MobileNumber);

    const f = controllerFixture(role, status, { registeredUser, env: {
      MAIL_DEV_RECIPIENT: 'shared-inbox@example.invalid', OTP_REGISTERED_EMAIL_USER_IDS: '2',
    } });
    // Simulate an already-open session with old contact fields.
    f.req.user.Email = 'old@example.invalid';
    f.req.user.MobileNumber = '9000000000';
    await f.controller[handler](f.req, f.res, next);
    assert.equal(f.res.statusCode, 200);
    assert.equal(f.calls.deliveries[0].mail.to, 'updated@example.invalid');

    // A subsequent edit must also be picked up without logging out.
    registeredUser.Email = 'newest@example.invalid';
    await f.controller[handler](f.req, f.res, next);
    assert.equal(f.calls.deliveries[1].mail.to, 'newest@example.invalid');
  });
}

test('Missing registered email cannot send an OTP to a shared development inbox', () => {
  const helper = load('utils/otpDelivery.js', { '../config/db': {}, './mailer': {}, './otp': {} }, {
    MAIL_DEV_RECIPIENT: 'shared-inbox@example.invalid',
  });
  assert.equal(helper.resolveOtpRecipient(null, 7), null);
  assert.equal(helper.resolveOtpRecipient('   ', 7), null);
  assert.equal(helper.resolveOtpRecipient(' updated@example.invalid ', 7), 'updated@example.invalid');
});
