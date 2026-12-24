// Admin portal and role tests: npm test
// Uses an in-memory MongoDB replica set (mongodb-memory-server), so no real database is touched.
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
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

const admin = () => loginAs('VE90001');
const prizeInput = { name: 'Test Speaker', type: 'physical', currency: 'VE', entryFee: 100, winnerCount: 1, image: '/assets/giveaway/airpods-pro.webp' };
const inDays = (n) => new Date(Date.now() + n * 86400000).toISOString();

const ADMIN_ROUTES = [
  ['GET', '/admin/stats'], ['GET', '/admin/overview'], ['GET', '/admin/giveaways'], ['POST', '/admin/giveaways'],
  ['PATCH', '/admin/giveaways/GW-2026-12'], ['POST', '/admin/giveaways/GW-2026-12/publish'], ['POST', '/admin/giveaways/GW-2026-12/end'],
  ['POST', '/admin/giveaways/GW-2026-12/select-winners'], ['POST', '/admin/giveaways/GW-2026-12/publish-winners'], ['POST', '/admin/giveaways/GW-2026-12/verify-winners'],
  ['GET', '/admin/participants'], ['GET', '/admin/participants/VE10025'], ['GET', '/admin/entries'], ['GET', '/admin/transactions'],
  ['GET', '/admin/winners'], ['POST', '/admin/winners/000000000000000000000000/verify'], ['POST', '/admin/winners/000000000000000000000000/disqualify'],
  ['GET', '/admin/claims'], ['GET', '/admin/claims/export'], ['GET', '/admin/claims/000000000000000000000000'],
  ['PATCH', '/admin/claims/000000000000000000000000/status'], ['POST', '/admin/claims/000000000000000000000000/notes'],
  ['GET', '/admin/members'], ['PATCH', '/admin/members/VE20001/block'], ['GET', '/admin/fraud'], ['PATCH', '/admin/fraud/000000000000000000000000'],
  ['GET', '/admin/audit'], ['GET', '/admin/settings'], ['PATCH', '/admin/settings'],
];

test('every admin route refuses visitors, customers, bad tokens and expired tokens', async () => {
  const customer = await loginAs('VE10025');
  const id = (await User.findOne({ userId: 'VE90001' })).id;
  const expired = jwt.sign({ sub: id, exp: Math.floor(Date.now() / 1000) - 60 }, process.env.JWT_SECRET);
  const forged = jwt.sign({ sub: id }, 'another-secret');
  for (const [method, path] of ADMIN_ROUTES) {
    for (const token of [undefined, 'not-a-token', expired, forged]) {
      const res = await call(method, path, { token });
      assert.equal(res.status, 401, `${method} ${path}`);
    }
    const res = await call(method, path, { token: customer, body: method === 'GET' ? undefined : { role: 'admin' } });
    assert.equal(res.status, 403, `${method} ${path}`);
  }
});

test('a customer cannot change their own role', async () => {
  const token = await loginAs('VE10025');
  const res = await call('PATCH', '/me', { token, body: { name: 'New Name', role: 'admin', balances: { VE: 999999 } } });
  assert.equal(res.status, 200);
  const user = await User.findOne({ userId: 'VE10025' });
  assert.equal(user.role, 'user');
  assert.equal(user.name, 'New Name');
  assert.equal(user.balances.VE, 850);
});

test('dashboard figures come from the database', async () => {
  const res = await call('GET', '/admin/stats', { token: await admin() });
  assert.equal(res.status, 200);
  assert.equal(res.body.totals.customers, await User.countDocuments({ role: 'user' }));
  assert.equal(res.body.totals.entries, await Participation.countDocuments());
  assert.equal(res.body.totals.activeGiveaways, 1);
  assert.equal(res.body.totals.endedGiveaways, 1);
});

test('a draft stays private until published, and bad values are refused', async () => {
  const token = await admin();
  const make = (extra) => call('POST', '/admin/giveaways', { token, body: { title: 'Spring', startAt: inDays(30), endAt: inDays(40), draft: true, prizes: [prizeInput], ...extra } });
  assert.equal((await make({ endAt: inDays(29) })).status, 400);
  assert.equal((await make({ prizes: [{ ...prizeInput, currency: 'INR' }] })).status, 400);
  assert.equal((await make({ prizes: [{ ...prizeInput, entryFee: -5 }] })).status, 400);
  assert.equal((await make({ prizes: [{ ...prizeInput, image: 'javascript:alert(1)' }] })).status, 400);

  const draft = await make({});
  assert.equal(draft.status, 201);
  const id = draft.body.id;
  assert.equal((await call('GET', '/giveaways/current')).body.nextStartDate, null);
  assert.ok(!(await call('GET', '/giveaways')).body.giveaways.some((g) => g.id === id));

  const edited = await call('PATCH', `/admin/giveaways/${id}`, { token, body: { title: 'Spring rewards', prizes: [{ ...prizeInput, entryFee: 150 }] } });
  assert.equal(edited.status, 200);
  assert.equal((await call('POST', `/admin/giveaways/${id}/publish`, { token })).status, 200);
  assert.ok((await call('GET', '/giveaways/current')).body.nextStartDate);
});

test('fees cannot change once a giveaway has entries', async () => {
  const token = await admin();
  const list = (await call('GET', '/admin/giveaways', { token })).body.giveaways.find((g) => g.id === 'GW-2026-12');
  const prizes = list.prizes.map((p, i) => (i ? p : { ...p, entryFee: 1 }));
  const res = await call('PATCH', '/admin/giveaways/GW-2026-12', { token, body: { prizes } });
  assert.equal(res.status, 409);
  assert.equal(res.body.code, 'GIVEAWAY_LOCKED');
  assert.equal((await call('PATCH', '/admin/giveaways/GW-2026-12', { token, body: { title: 'Renamed' } })).status, 200);
});

test('winners are private until verified and published', async () => {
  const token = await admin();
  await call('POST', '/admin/giveaways/GW-2026-12/end', { token });
  await call('POST', '/admin/giveaways/GW-2026-12/select-winners', { token });
  const again = await call('POST', '/admin/giveaways/GW-2026-12/select-winners', { token });
  assert.equal(again.body.summary.reduce((n, s) => n + s.added, 0), 0);
  assert.equal((await call('GET', '/giveaways/GW-2026-12/winners')).body.announced, false);

  const early = await call('POST', '/admin/giveaways/GW-2026-12/publish-winners', { token });
  assert.equal(early.body.code, 'WINNERS_NOT_VERIFIED');
  const { winners } = (await call('GET', '/admin/winners?giveaway=GW-2026-12', { token })).body;
  assert.equal((await call('POST', `/admin/winners/${winners[0].id}/verify`, { token })).status, 200);
  const rest = await call('POST', '/admin/giveaways/GW-2026-12/verify-winners', { token });
  assert.equal(rest.body.verified, winners.length - 1);
  assert.equal((await call('POST', '/admin/giveaways/GW-2026-12/publish-winners', { token })).status, 200);
  assert.equal((await call('GET', '/giveaways/GW-2026-12/winners')).body.announced, true);
});

test('claims can be noted and rejected, and a closed claim stays closed', async () => {
  await seed({ ended: true });
  const winner = await loginAs('VE10025');
  await call('POST', '/giveaways/GW-2026-12/claim', { token: winner, body: { details: { fullName: 'Test User', phone: '9876543210', address: '12 Demo Street, Area', city: 'Hyderabad', state: 'Telangana', pin: '500001' } } });
  const token = await admin();
  const [claim] = (await call('GET', '/admin/claims', { token })).body.claims;
  assert.equal((await call('POST', `/admin/claims/${claim.id}/notes`, { token, body: { text: 'Phoned the winner' } })).status, 201);
  assert.equal((await call('PATCH', `/admin/claims/${claim.id}/status`, { token, body: { status: 'rejected' } })).status, 400);
  assert.equal((await call('PATCH', `/admin/claims/${claim.id}/status`, { token, body: { status: 'rejected', note: 'Address invalid' } })).status, 200);
  assert.equal((await call('PATCH', `/admin/claims/${claim.id}/status`, { token, body: { status: 'processing' } })).status, 409);
  const detail = (await call('GET', `/admin/claims/${claim.id}`, { token })).body.claim;
  assert.equal(detail.notes.length, 2);
  const me = (await call('GET', '/me', { token: winner })).body;
  assert.equal(me.claim.status, 'rejected');
  assert.ok(!JSON.stringify(me).includes('Address invalid'));
});

test('pausing entries stops joins and is audited; audit entries cannot be changed', async () => {
  const token = await admin();
  await call('PATCH', '/admin/settings', { token, body: { joinsPaused: true } });
  const customer = await loginAs('VE10025');
  const res = await call('POST', '/giveaways/GW-2026-12/join', { token: customer, body: { prizeId: 'PRIZE-001' } });
  assert.equal(res.body.code, 'JOINS_PAUSED');
  const audit = (await call('GET', '/admin/audit?action=SETTINGS_UPDATED', { token })).body.logs;
  assert.equal(audit[0].admin, 'VE90001');
  assert.equal((await call('DELETE', '/admin/audit', { token })).status, 404);
  assert.equal((await call('PATCH', `/admin/audit/${audit[0].id}`, { token, body: {} })).status, 404);
});

test('participant details leave out contact and password data', async () => {
  const token = await admin();
  const res = await call('GET', '/admin/participants/VE30000', { token });
  assert.equal(res.status, 200);
  assert.equal(res.body.entries.length, 2);
  assert.ok(!/passwordHash|email|phone/.test(JSON.stringify(res.body)));
  assert.equal((await call('GET', '/admin/participants?search=VE300&status=entered', { token })).status, 200);
  assert.equal((await call('GET', '/admin/fraud', { token })).status, 200);
});

test('changing a password needs the old one and signs out earlier sessions', async () => {
  const user = await User.findOne({ userId: 'VE30000' });
  const old = jwt.sign({ sub: user.id, iat: Math.floor(Date.now() / 1000) - 60 }, process.env.JWT_SECRET);
  const change = (body) => call('POST', '/me/password', { token: old, body });
  assert.equal((await change({ current: 'wrong-one1', next: 'brandNew123' })).body.code, 'WRONG_PASSWORD');
  assert.equal((await change({ current: DEMO_PASSWORD, next: 'short' })).body.code, 'WEAK_PASSWORD');
  const done = await change({ current: DEMO_PASSWORD, next: 'brandNew123' });
  assert.equal(done.status, 200);
  assert.equal((await call('GET', '/me', { token: old })).status, 401);
  assert.equal((await call('GET', '/me', { token: done.body.token })).status, 200);
  assert.equal((await call('POST', '/auth/login', { body: { userId: 'VE30000', password: 'brandNew123' } })).status, 200);
});

test('the shared demo accounts keep their password', async () => {
  const token = await loginAs('VE10025');
  const res = await call('POST', '/me/password', { token, body: { current: DEMO_PASSWORD, next: 'brandNew123' } });
  assert.equal(res.body.code, 'DEMO_ACCOUNT');
});

test('the draw fingerprint is published early and reproduces the winners after publishing', async () => {
  const { verifyDraw } = await import('../../src/utils/verifyDraw.js');
  await call('GET', '/giveaways/current');
  const before = (await call('GET', '/giveaways/GW-2026-12/draw')).body;
  assert.match(before.commitment, /^[0-9a-f]{64}$/);
  assert.equal(before.seed, undefined);
  assert.ok(!JSON.stringify((await call('GET', '/giveaways/current')).body).includes('drawSeed'));

  const token = await admin();
  await call('POST', '/admin/giveaways/GW-2026-12/end', { token });
  await call('POST', '/admin/giveaways/GW-2026-12/select-winners', { token });
  assert.equal((await call('GET', '/giveaways/GW-2026-12/draw')).body.revealed, false);
  await call('POST', '/admin/giveaways/GW-2026-12/verify-winners', { token });
  await call('POST', '/admin/giveaways/GW-2026-12/publish-winners', { token });

  const after = (await call('GET', '/giveaways/GW-2026-12/draw')).body;
  assert.equal(after.commitment, before.commitment);
  const check = await verifyDraw(after);
  assert.ok(check.fingerprintMatches);
  assert.ok(check.results.every((r) => r.matches));
  const tampered = { ...after, prizes: after.prizes.map((p) => ({ ...p, winners: p.tickets.filter((t) => !p.winners.includes(t)).slice(0, p.winners.length) })) };
  assert.ok((await verifyDraw(tampered)).results.some((r) => !r.matches));
});

test('rate limit counts are kept in the database and reset after the window', async () => {
  const { MongoStore } = await import('../src/middleware/rateStore.js');
  const store = new MongoStore('t:');
  store.init({ windowMs: 200 });
  assert.equal((await store.increment('a')).totalHits, 1);
  assert.equal((await store.increment('a')).totalHits, 2);
  await new Promise((r) => setTimeout(r, 250));
  assert.equal((await store.increment('a')).totalHits, 1);
});
