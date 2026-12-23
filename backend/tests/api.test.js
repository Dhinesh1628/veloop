// API tests: npm test
// Uses an in-memory MongoDB replica set (mongodb-memory-server), so no real database is touched.
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { fileURLToPath } from 'node:url';

// reuse the MongoDB binary already downloaded into backend/node_modules/.cache
const downloadDir = fileURLToPath(new URL('../node_modules/.cache/mongodb-memory-server', import.meta.url));

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret';
const { default: app } = await import('../src/app.js');
const { seed, DEMO_PASSWORD } = await import('../scripts/seed.js');
const { default: User } = await import('../src/models/User.js');
const { default: Participation } = await import('../src/models/Participation.js');
const { default: EntryTransaction } = await import('../src/models/EntryTransaction.js');
const { default: Giveaway } = await import('../src/models/Giveaway.js');

let mongo, server, base;

before(async () => {
  mongo = await MongoMemoryReplSet.create({ replSet: { count: 1 }, binary: { downloadDir } });
  await mongoose.connect(mongo.getUri());
  server = app.listen(0);
  base = `http://127.0.0.1:${server.address().port}/api`;
});

after(async () => {
  server.close();
  await mongoose.disconnect();
  await mongo.stop();
});

beforeEach(() => seed());

async function call(method, path, { token, body, headers } = {}) {
  const res = await fetch(base + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, body: await res.json() };
}

async function loginAs(userId) {
  const res = await call('POST', '/auth/login', { body: { userId, password: DEMO_PASSWORD } });
  assert.equal(res.status, 200);
  return res.body.token;
}

const balance = async (userId, currency) => (await User.findOne({ userId })).balances[currency];
const entries = async (userId, prizeId) => {
  const user = await User.findOne({ userId });
  return Participation.countDocuments({ user: user._id, prizeId });
};

test('join deducts the right currency and amount', async () => {
  const token = await loginAs('VE10025');
  const res = await call('POST', '/giveaways/GW-2026-12/join', { token, body: { prizeId: 'PRIZE-003' } });

  assert.equal(res.status, 201);
  assert.equal(res.body.currency, 'SVE');
  assert.equal(res.body.amount, 500);
  assert.equal(await balance('VE10025', 'SVE'), 700);
  assert.equal(await balance('VE10025', 'VE'), 850);
  assert.equal(await entries('VE10025', 'PRIZE-003'), 1);
  assert.equal(await EntryTransaction.countDocuments({ prizeId: 'PRIZE-003' }), 1);
});

test('amount, currency and userId sent by the client are ignored', async () => {
  const token = await loginAs('VE10025');
  const res = await call('POST', '/giveaways/GW-2026-12/join', {
    token,
    body: { prizeId: 'PRIZE-001', amount: 1, currency: 'TOKEN', userId: 'VE20001' },
  });

  assert.equal(res.status, 201);
  assert.equal(res.body.amount, 250);
  assert.equal(await balance('VE10025', 'VE'), 600);
  assert.equal(await balance('VE10025', 'TOKEN'), 1500);
  assert.equal(await balance('VE20001', 'VE'), 120);
});

test('joining the same prize twice is rejected', async () => {
  const token = await loginAs('VE10025');
  await call('POST', '/giveaways/GW-2026-12/join', { token, body: { prizeId: 'PRIZE-001' } });
  const res = await call('POST', '/giveaways/GW-2026-12/join', { token, body: { prizeId: 'PRIZE-001' } });

  assert.equal(res.status, 409);
  assert.equal(res.body.code, 'ALREADY_PARTICIPATING');
  assert.equal(await balance('VE10025', 'VE'), 600);
});

test('two requests at the same time create one entry and one charge', async () => {
  const token = await loginAs('VE10025');
  const join = () => call('POST', '/giveaways/GW-2026-12/join', { token, body: { prizeId: 'PRIZE-002' } });
  const results = await Promise.all([join(), join(), join()]);

  assert.equal(results.filter((r) => r.status === 201).length, 1);
  assert.equal(await entries('VE10025', 'PRIZE-002'), 1);
  assert.equal(await balance('VE10025', 'VE'), 650);
});

test('the same idempotency key returns the same result', async () => {
  const token = await loginAs('VE10025');
  const headers = { 'Idempotency-Key': 'click-1' };
  const first = await call('POST', '/giveaways/GW-2026-12/join', { token, headers, body: { prizeId: 'PRIZE-004' } });
  const second = await call('POST', '/giveaways/GW-2026-12/join', { token, headers, body: { prizeId: 'PRIZE-004' } });

  assert.equal(first.status, 201);
  assert.equal(second.status, 200);
  assert.equal(second.body.transactionId, first.body.transactionId);
  assert.equal(await balance('VE10025', 'VE'), 350);
});

test('not enough balance is rejected without charging', async () => {
  const token = await loginAs('VE20001');
  const res = await call('POST', '/giveaways/GW-2026-12/join', { token, body: { prizeId: 'PRIZE-003' } });

  assert.equal(res.status, 402);
  assert.equal(res.body.code, 'INSUFFICIENT_SVE_BALANCE');
  assert.deepEqual(res.body.details, { currency: 'SVE', shortBy: 420 });
  assert.equal(await balance('VE20001', 'SVE'), 80);
  assert.equal(await entries('VE20001', 'PRIZE-003'), 0);
});

test('joining without logging in is rejected', async () => {
  const res = await call('POST', '/giveaways/GW-2026-12/join', { body: { prizeId: 'PRIZE-001' } });
  assert.equal(res.status, 401);
  assert.equal(res.body.code, 'LOGIN_REQUIRED');
});

test('a fake token is rejected', async () => {
  const res = await call('POST', '/giveaways/GW-2026-12/join', { token: 'not-a-real-token', body: { prizeId: 'PRIZE-001' } });
  assert.equal(res.status, 401);
});

test('an unknown prize is rejected', async () => {
  const token = await loginAs('VE10025');
  const res = await call('POST', '/giveaways/GW-2026-12/join', { token, body: { prizeId: 'PRIZE-999' } });
  assert.equal(res.status, 404);
  assert.equal(res.body.code, 'PRIZE_NOT_FOUND');
});

test('winners are hidden while the giveaway is live', async () => {
  const res = await call('GET', '/giveaways/GW-2026-12/winners');
  assert.equal(res.body.announced, false);
  assert.deepEqual(res.body.winners, {});
});

test('joining an ended giveaway is rejected', async () => {
  await seed({ ended: true });
  const token = await loginAs('VE20001');
  const res = await call('POST', '/giveaways/GW-2026-12/join', { token, body: { prizeId: 'PRIZE-006' } });
  assert.equal(res.status, 400);
  assert.equal(res.body.code, 'GIVEAWAY_ENDED');
});

test('ended giveaway shows masked winners with the right counts', async () => {
  await seed({ ended: true });
  const res = await call('GET', '/giveaways/GW-2026-12/winners');
  const giveaway = await Giveaway.findOne({ giveawayId: 'GW-2026-12' });

  assert.equal(res.body.announced, true);
  for (const prize of giveaway.prizes) {
    assert.equal(res.body.winners[prize.prizeId].length, prize.winnerCount);
  }
  assert.equal(res.body.winners['PRIZE-001'].length, 1);
  assert.ok(res.body.winners['PRIZE-002'].includes('VE****25'));
  assert.ok(Object.values(res.body.winners).flat().every((id) => id.includes('****')));
});

test('only the winner can claim, with the fields their prize needs', async () => {
  await seed({ ended: true });

  const loser = await loginAs('VE20001');
  const denied = await call('POST', '/giveaways/GW-2026-12/claim', { token: loser, body: { details: { email: 'a@b.com' } } });
  assert.equal(denied.status, 403);

  const winner = await loginAs('VE10025');
  const missing = await call('POST', '/giveaways/GW-2026-12/claim', { token: winner, body: { details: { email: 'a@b.com' } } });
  assert.equal(missing.status, 422); // Apple Watch is physical, so an address is required

  const details = { fullName: 'Test User', phone: '9876543210', address: '12 Demo Street, Area', city: 'Hyderabad', state: 'Telangana', pin: '500001' };
  const ok = await call('POST', '/giveaways/GW-2026-12/claim', { token: winner, body: { details } });
  assert.equal(ok.status, 201);

  const again = await call('POST', '/giveaways/GW-2026-12/claim', { token: winner, body: { details } });
  assert.equal(again.status, 409);

  const me = await call('GET', '/me', { token: winner });
  assert.equal(me.body.claim.status, 'submitted');
  assert.equal(me.body.claim.destination.city, 'Hyderabad');
  assert.equal(me.body.claim.destination.phone, undefined);
});

test('entry history returns transaction receipts for the logged in user', async () => {
  const token = await loginAs('VE10025');
  await call('POST', '/giveaways/GW-2026-12/join', { token, body: { prizeId: 'PRIZE-003' } });

  const history = await call('GET', '/me/history', { token });
  assert.equal(history.status, 200);
  assert.equal(history.body.entries.length, 1);
  assert.equal(history.body.entries[0].prizeId, 'PRIZE-003');
  assert.equal(history.body.entries[0].amount, 500);
  assert.equal(history.body.entries[0].balanceBefore, 1200);
  assert.equal(history.body.entries[0].balanceAfter, 700);
});

test('admin routes reject non-admins and allow claim updates and winner selection', async () => {
  const userToken = await loginAs('VE10025');
  const denied = await call('GET', '/admin/overview', { token: userToken });
  assert.equal(denied.status, 403);
  assert.equal(denied.body.code, 'ADMIN_REQUIRED');

  const adminToken = await loginAs('VE90001');
  const endedRes = await call('POST', '/admin/giveaways/GW-2026-12/end', { token: adminToken });
  assert.equal(endedRes.status, 200);
  assert.equal(endedRes.body.giveaway.status, 'ended');

  const selected = await call('POST', '/admin/giveaways/GW-2026-12/select-winners', { token: adminToken });
  assert.equal(selected.status, 200);
  assert.ok(Array.isArray(selected.body.summary));

  // Seed ended giveaway so VE10025 is a winner and submits a claim
  await seed({ ended: true });
  const adminToken2 = await loginAs('VE90001');
  const winnerToken = await loginAs('VE10025');
  await call('POST', '/giveaways/GW-2026-12/claim', {
    token: winnerToken,
    body: { details: { fullName: 'Test User', phone: '9876543210', address: '12 Demo Street, Area', city: 'Hyderabad', state: 'Telangana', pin: '500001' } },
  });

  const overview = await call('GET', '/admin/overview', { token: adminToken2 });
  assert.equal(overview.status, 200);
  assert.equal(overview.body.claims.length, 1);
  const claimId = overview.body.claims[0].id;

  const updated = await call('PATCH', `/admin/claims/${claimId}/status`, {
    token: adminToken2,
    body: { status: 'processing' },
  });
  assert.equal(updated.status, 200);
  assert.equal(updated.body.status, 'processing');

  const me = await call('GET', '/me', { token: winnerToken });
  assert.equal(me.body.claim.status, 'processing');
});

test('rapid multi-account joins from the same device trigger fraud block', async () => {
  const headers = { 'X-Device-Id': 'shared-device-999' };
  const u1 = await loginAs('VE53730');
  const u2 = await loginAs('VE53843');
  const u3 = await loginAs('VE53956');

  const r1 = await call('POST', '/giveaways/GW-2026-12/join', { token: u1, headers, body: { prizeId: 'PRIZE-001' } });
  const r2 = await call('POST', '/giveaways/GW-2026-12/join', { token: u2, headers, body: { prizeId: 'PRIZE-001' } });
  const r3 = await call('POST', '/giveaways/GW-2026-12/join', { token: u3, headers, body: { prizeId: 'PRIZE-001' } });

  assert.equal(r1.status, 201);
  assert.equal(r2.status, 201);
  assert.equal(r3.status, 403);
  assert.equal(r3.body.code, 'SUSPICIOUS_ACTIVITY');
});

test('login needs the right password', async () => {
  const wrong = await call('POST', '/auth/login', { body: { userId: 'VE90001', password: 'wrong' } });
  assert.equal(wrong.status, 401);
  assert.equal(wrong.body.code, 'INVALID_CREDENTIALS');
  assert.equal(wrong.body.token, undefined);

  const missing = await call('POST', '/auth/login', { body: { userId: 'VE90001' } });
  assert.equal(missing.status, 400);
});

test('an unknown member ID gets the same answer as a wrong password', async () => {
  const res = await call('POST', '/auth/login', { body: { userId: 'VE99999', password: DEMO_PASSWORD } });
  assert.equal(res.status, 401);
  assert.equal(res.body.code, 'INVALID_CREDENTIALS');
});

test('passwords are stored hashed', async () => {
  const user = await User.findOne({ userId: 'VE10025' }).select('+passwordHash');
  assert.ok(user.passwordHash);
  assert.ok(!user.passwordHash.includes(DEMO_PASSWORD));
});

test('a blocked member cannot join, and can again after being unblocked', async () => {
  const admin = await loginAs('VE90001');
  const token = await loginAs('VE10025');
  const block = (blocked) => call('PATCH', '/admin/members/VE10025/block', { token: admin, body: { blocked } });
  const join = () => call('POST', '/giveaways/GW-2026-12/join', { token, body: { prizeId: 'PRIZE-003' } });

  assert.equal((await block(true)).status, 200);
  const denied = await join();
  assert.equal(denied.status, 403);
  assert.equal(denied.body.code, 'ACCOUNT_BLOCKED');
  assert.equal(await balance('VE10025', 'SVE'), 1200);

  assert.equal((await block(false)).status, 200);
  assert.equal((await join()).status, 201);
});

test('a blocked winner cannot login, read /me, or submit a claim', async () => {
  await seed({ ended: true });
  const token = await loginAs('VE10025');
  await User.updateOne({ userId: 'VE10025' }, { blocked: true });

  const loginRes = await call('POST', '/auth/login', { body: { userId: 'VE10025', password: DEMO_PASSWORD } });
  assert.equal(loginRes.status, 403);
  assert.equal(loginRes.body.code, 'ACCOUNT_BLOCKED');

  const meRes = await call('GET', '/me', { token });
  assert.equal(meRes.status, 403);
  assert.equal(meRes.body.code, 'ACCOUNT_BLOCKED');

  const histRes = await call('GET', '/me/history', { token });
  assert.equal(histRes.status, 403);
  assert.equal(histRes.body.code, 'ACCOUNT_BLOCKED');

  const res = await call('POST', '/giveaways/GW-2026-12/claim', { token, body: { details: {} } });
  assert.equal(res.status, 403);
  assert.equal(res.body.code, 'ACCOUNT_BLOCKED');
});

test('only admins can block, and admins cannot be blocked', async () => {
  const user = await loginAs('VE10025');
  const denied = await call('PATCH', '/admin/members/VE20001/block', { token: user, body: { blocked: true } });
  assert.equal(denied.status, 403);

  const admin = await loginAs('VE90001');
  const self = await call('PATCH', '/admin/members/VE90001/block', { token: admin, body: { blocked: true } });
  assert.equal(self.body.code, 'CANNOT_BLOCK_ADMIN');
});

test('claims export is admin only and escapes spreadsheet formulas', async () => {
  await seed({ ended: true });
  const winner = await loginAs('VE10025');
  const details = { fullName: '=1+1 Test', phone: '9876543210', address: '12 Demo Street, Area', city: 'Hyderabad', state: 'Telangana', pin: '500001' };
  await call('POST', '/giveaways/GW-2026-12/claim', { token: winner, body: { details } });

  const get = (token) => fetch(base + '/admin/claims/export', { headers: { Authorization: `Bearer ${token}` } });
  assert.equal((await get(winner)).status, 403);

  const res = await get(await loginAs('VE90001'));
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /text\/csv/);
  const csv = await res.text();
  assert.ok(csv.includes('"VE10025"'));
  assert.ok(csv.includes('"12 Demo Street, Area"'));
  assert.ok(csv.includes(`"'=1+1 Test"`));
});

test('behind a proxy, members on different IPs are not blocked as one', async () => {
  app.set('trust proxy', 1);
  try {
    for (let i = 0; i < 7; i++) {
      const token = await loginAs('VE' + (30000 + i * 113));
      const res = await call('POST', '/giveaways/GW-2026-12/join', {
        token,
        headers: { 'X-Forwarded-For': `203.0.113.${i + 1}` },
        body: { prizeId: 'PRIZE-006' },
      });
      assert.notEqual(res.body.code, 'SUSPICIOUS_ACTIVITY');
    }
  } finally {
    app.set('trust proxy', false);
  }
});

test('one entry per giveaway: a second prize is rejected without charging', async () => {
  const token = await loginAs('VE10025');
  const headers = { 'Idempotency-Key': 'shared-key' };
  const first = await call('POST', '/giveaways/GW-2026-12/join', { token, headers, body: { prizeId: 'PRIZE-004' } });
  const second = await call('POST', '/giveaways/GW-2026-12/join', { token, headers, body: { prizeId: 'PRIZE-003' } });
  assert.equal(first.status, 201);
  assert.equal(second.status, 409);
  assert.equal(second.body.code, 'ALREADY_PARTICIPATING');
  const user = await User.findOne({ userId: 'VE10025' });
  assert.equal(user.balances.SVE, 1200);
});

test('two different prizes at the same time still create only one entry', async () => {
  const token = await loginAs('VE10025');
  const join = (prizeId) => call('POST', '/giveaways/GW-2026-12/join', { token, body: { prizeId } });
  const results = await Promise.all([join('PRIZE-001'), join('PRIZE-002')]);
  assert.deepEqual(results.map((r) => r.status).sort(), [201, 409]);
  const demo = await User.findOne({ userId: 'VE10025' });
  assert.equal(await mongoose.model('Participation').countDocuments({ user: demo._id }), 1);
});

test('an empty idempotency key is ignored', async () => {
  for (const index of [218, 219]) {
    const token = await loginAs('VE' + (30000 + index * 113));
    const res = await call('POST', '/giveaways/GW-2026-12/join', {
      token,
      headers: { 'Idempotency-Key': '' },
      body: { prizeId: 'PRIZE-001' },
    });
    assert.equal(res.status, 201);
  }
});

test('invalid claimId returns 400 VALIDATION_ERROR instead of 500', async () => {
  const admin = await loginAs('VE90001');
  const res = await call('PATCH', '/admin/claims/not-an-object-id/status', {
    token: admin,
    body: { status: 'processing' },
  });
  assert.equal(res.status, 400);
  assert.equal(res.body.code, 'VALIDATION_ERROR');
});

test('distinct devices on same IP are not falsely blocked for 5 joins', async () => {
  for (let i = 0; i < 5; i++) {
    const token = await loginAs('VE' + (30000 + (213 + i) * 113));
    const res = await call('POST', '/giveaways/GW-2026-12/join', {
      token,
      headers: { 'X-Device-Id': `unique-device-${i}` },
      body: { prizeId: 'PRIZE-006' },
    });
    assert.equal(res.status, 201);
  }
});

test('blocked users are excluded from winner selection', async () => {
  const admin = await loginAs('VE90001');
  const { default: Winner } = await import('../src/models/Winner.js');
  // Block all users except VE10025, join VE10025 to PRIZE-001, end giveaway, select winners
  const demo = await User.findOne({ userId: 'VE10025' });
  await User.updateMany({ _id: { $ne: demo._id }, role: 'user' }, { blocked: true });
  const token = await loginAs('VE10025');
  await call('POST', '/giveaways/GW-2026-12/join', { token, body: { prizeId: 'PRIZE-001' } });
  await call('POST', '/admin/giveaways/GW-2026-12/end', { token: admin });
  await call('POST', '/admin/giveaways/GW-2026-12/select-winners', { token: admin });

  const giveaway = await Giveaway.findOne({ giveawayId: 'GW-2026-12' });
  const winners = await Winner.find({ giveaway: giveaway._id, prizeId: 'PRIZE-001' });
  assert.equal(winners.length, 1);
  assert.equal(String(winners[0].user), String(demo._id));
});

test('checkPassword handles malformed hashes without throwing', async () => {
  const { checkPassword } = await import('../src/utils/password.js');
  assert.equal(checkPassword('demo1234', null), false);
  assert.equal(checkPassword('demo1234', 'no-colon'), false);
  assert.equal(checkPassword('demo1234', 'salt:short'), false);
});

test('new read endpoints return only what the caller may see', async () => {
  const token = await loginAs('VE10025');
  await call('POST', '/giveaways/GW-2026-12/join', { token, body: { prizeId: 'PRIZE-001' } });
  assert.equal((await call('GET', '/giveaways/GW-2026-12')).body.prizes.length, 6);
  assert.deepEqual((await call('GET', '/giveaways/GW-2026-12/my-status', { token })).body.joined, ['PRIZE-001']);
  assert.deepEqual((await call('GET', '/giveaways/GW-2026-12/my-claim', { token })).body.claims, []);
  assert.equal((await call('GET', '/giveaways/GW-2026-12/my-status')).status, 401);
  assert.equal((await call('GET', '/giveaways/previous/winners')).status, 200);
});

test('the device identifier is stored only as a hash', async () => {
  const token = await loginAs('VE10025');
  await call('POST', '/giveaways/GW-2026-12/join', {
    token,
    headers: { 'X-Device-Id': 'my-raw-device' },
    body: { prizeId: 'PRIZE-001' },
  });
  const logs = await mongoose.model('AuditLog').find({ action: 'JOIN_GIVEAWAY' });
  assert.match(logs[0].deviceId, /^[a-f0-9]{64}$/);
});

const newMember = { name: 'Test Member', email: 'test.member@example.com', phone: '9876543210', password: 'testpass123', acceptTerms: true };

test('a new member can register, log in by email, and cannot choose role or balance', async () => {
  const created = await call('POST', '/auth/register', { body: { ...newMember, role: 'admin', balances: { VE: 999999 } } });
  assert.equal(created.status, 201);
  const me = await call('GET', '/me', { token: created.body.token });
  assert.equal(me.body.user.role, 'user');
  assert.equal(me.body.user.balances.VE, 500);
  const login = await call('POST', '/auth/login', { body: { userId: 'Test.Member@example.com', password: 'testpass123' } });
  assert.equal(login.status, 200);
});

test('registration rejects a duplicate email and weak details', async () => {
  await call('POST', '/auth/register', { body: newMember });
  const again = await call('POST', '/auth/register', { body: newMember });
  assert.equal(again.body.code, 'EMAIL_TAKEN');
  const weak = await call('POST', '/auth/register', { body: { ...newMember, email: 'x@y.in', password: 'short', acceptTerms: false } });
  assert.equal(weak.status, 422);
  assert.deepEqual(weak.body.details.fields, ['password', 'acceptTerms']);
});

const DAY_MS = 24 * 60 * 60 * 1000;
const schedule = (token, daysAhead) =>
  call('POST', '/admin/giveaways', {
    token,
    body: { title: 'January Giveaway', startAt: new Date(Date.now() + daysAhead * DAY_MS), durationDays: 14 },
  });

test('an admin can schedule the next giveaway, and only its start date is public', async () => {
  const admin = await loginAs('VE90001');
  assert.equal((await schedule(await loginAs('VE10025'), 30)).status, 403);
  assert.equal((await call('GET', '/giveaways/current')).body.nextStartDate, null);

  const created = await schedule(admin, 30);
  assert.equal(created.status, 201);
  const current = await call('GET', '/giveaways/current');
  assert.equal(current.body.giveaway.id, 'GW-2026-12');
  assert.ok(current.body.nextStartDate);
  assert.equal((await call('GET', `/giveaways/${created.body.id}`)).status, 404);
  assert.equal((await schedule(admin, 60)).body.code, 'NEXT_ALREADY_SCHEDULED');
});

test('the next giveaway cannot start inside the claim window', async () => {
  const res = await schedule(await loginAs('VE90001'), 15);
  assert.equal(res.status, 400);
  assert.equal(res.body.code, 'START_TOO_EARLY');
});

test('a new giveaway takes over, and members can enter it again', async () => {
  const token = await loginAs('VE10025');
  const join = (id) => call('POST', `/giveaways/${id}/join`, { token, body: { prizeId: 'PRIZE-005' } });
  assert.equal((await join('GW-2026-12')).status, 201);

  const { body } = await schedule(await loginAs('VE90001'), 30);
  await Giveaway.updateOne({ giveawayId: 'GW-2026-12' }, { endAt: new Date(Date.now() - 9 * DAY_MS) });
  await Giveaway.updateOne({ giveawayId: body.id }, { startAt: new Date(Date.now() - 1000) });

  assert.equal((await call('GET', '/giveaways/current')).body.giveaway.id, body.id);
  assert.equal((await call('GET', '/giveaways/GW-2026-12')).body.giveaway.status, 'archived');
  assert.equal((await join('GW-2026-12')).body.code, 'GIVEAWAY_ENDED');
  assert.equal((await join(body.id)).status, 201);
});

test('with no giveaway at all, the current endpoint answers with an empty result', async () => {
  await Giveaway.deleteMany({});
  const res = await call('GET', '/giveaways/current');
  assert.equal(res.status, 200);
  assert.equal(res.body.giveaway, null);
  assert.deepEqual(res.body.prizes, []);
});

test('a blocked burst is recorded as a CRITICAL fraud event', async () => {
  const headers = { 'X-Device-Id': 'one-device' };
  for (const id of ['VE53730', 'VE53843', 'VE53956']) {
    const token = await loginAs(id);
    await call('POST', '/giveaways/GW-2026-12/join', { token, headers, body: { prizeId: 'PRIZE-001' } });
  }
  const event = await mongoose.model('FraudEvent').findOne({ action: 'BLOCKED' });
  assert.equal(event.riskLevel, 'CRITICAL');
  assert.ok(event.riskScore >= 80);
});

test('a Token prize takes Tokens only', async () => {
  await User.updateOne({ userId: 'VE10025' }, { 'balances.TOKEN': 2500 });
  const token = await loginAs('VE10025');
  const res = await call('POST', '/giveaways/GW-2026-12/join', { token, body: { prizeId: 'PRIZE-006' } });
  assert.equal(res.status, 201);
  assert.equal(res.body.currency, 'TOKEN');
  assert.equal(await balance('VE10025', 'TOKEN'), 500);
  assert.equal(await balance('VE10025', 'VE'), 850);
  assert.equal(await balance('VE10025', 'SVE'), 1200);
});

test('account age and past blocks raise the risk score without blocking alone', async () => {
  const { evaluateJoinRisk } = await import('../src/utils/riskCheck.js');
  const FraudEvent = mongoose.model('FraudEvent');
  const user = await User.findOne({ userId: 'VE10025' });
  const input = { userId: user._id, giveawayId: new mongoose.Types.ObjectId(), ip: '203.0.113.9', deviceId: 'fresh' };

  await User.collection.updateOne({ _id: user._id }, { $set: { createdAt: new Date(Date.now() - 90 * 86400000) } });
  assert.equal((await evaluateJoinRisk(input)).riskScore, 10);

  await User.collection.updateOne({ _id: user._id }, { $set: { createdAt: new Date() } });
  assert.equal((await evaluateJoinRisk(input)).riskScore, 25);

  await FraudEvent.create({ user: user._id, giveaway: input.giveawayId, action: 'BLOCKED', riskScore: 90, riskLevel: 'CRITICAL' });
  const result = await evaluateJoinRisk(input);
  assert.equal(result.riskScore, 50);
  assert.equal(result.blocked, false);
});

test('an admin cannot enter a giveaway or claim a prize', async () => {
  const token = await loginAs('VE90001');
  const join = await call('POST', '/giveaways/GW-2026-12/join', { token, body: { prizeId: 'PRIZE-002' } });
  assert.equal(join.status, 403);
  assert.equal(join.body.code, 'MEMBER_ONLY');
  const claim = await call('POST', '/giveaways/GW-2026-12/claim', { token, body: {} });
  assert.equal(claim.body.code, 'MEMBER_ONLY');
});
