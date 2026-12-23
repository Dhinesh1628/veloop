// Admin portal: everything here is behind requireAuth + requireAdmin.
import mongoose from 'mongoose';
import Giveaway from '../models/Giveaway.js';
import User from '../models/User.js';
import Participation from '../models/Participation.js';
import EntryTransaction from '../models/EntryTransaction.js';
import Winner from '../models/Winner.js';
import PrizeClaim from '../models/PrizeClaim.js';
import AuditLog from '../models/AuditLog.js';
import FraudEvent from '../models/FraudEvent.js';
import Setting from '../models/Setting.js';
import { ApiError, formatGiveaway, formatPrize } from '../utils/helpers.js';
import { recordAdmin } from '../utils/audit.js';
import { checkWindow, parsePrizes } from '../utils/giveawayRules.js';
import { findCurrentGiveaway } from './giveawayController.js';

const PAGE = 20;
const pageOf = (req) => Math.max(1, Math.min(1000, Number.parseInt(req.query.page, 10) || 1));
const paged = (req, query) => query.skip((pageOf(req) - 1) * PAGE).limit(PAGE);
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const objectId = (value) => {
  if (!mongoose.isValidObjectId(value)) throw new ApiError(400, 'VALIDATION_ERROR');
  return value;
};
const prizeName = (giveaway, prizeId) => giveaway?.prizes?.find((p) => p.prizeId === prizeId)?.name || prizeId;
const member = (user) => ({ userId: user?.userId || 'Unknown', name: user?.name || '' });

async function byId(giveawayId) {
  const giveaway = await Giveaway.findOne({ giveawayId });
  if (!giveaway) throw new ApiError(404, 'GIVEAWAY_NOT_FOUND');
  return giveaway;
}

// an optional ?giveaway=GW-2026-12 filter for list pages
async function giveawayFilter(req) {
  const id = typeof req.query.giveaway === 'string' ? req.query.giveaway : '';
  return id ? { giveaway: (await byId(id))._id } : {};
}

const activity = (log) => ({
  id: log.id,
  action: log.action,
  admin: log.actor?.userId || null,
  userId: log.user?.userId || null,
  giveaway: log.giveaway?.giveawayId || null,
  prizeId: log.prizeId || null,
  result: log.result || null,
  riskLevel: log.riskLevel || null,
  riskScore: log.riskScore ?? null,
  createdAt: log.createdAt,
});
const withRefs = (query) => query.populate('user', 'userId').populate('actor', 'userId').populate('giveaway', 'giveawayId');

const entryRow = (p) => ({
  id: p.id,
  ...member(p.user),
  giveaway: p.giveaway?.title || '',
  prize: prizeName(p.giveaway, p.prizeId),
  amount: p.entryAmount,
  currency: p.entryCurrency,
  createdAt: p.createdAt,
});

const claimRow = (c) => ({
  id: c.id,
  ...member(c.user),
  giveaway: c.giveaway?.title || '',
  prize: prizeName(c.giveaway, c.prizeId),
  status: c.status,
  createdAt: c.createdAt,
});

// GET /api/admin/stats
export async function getStats(req, res) {
  const since = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000);
  const current = await findCurrentGiveaway();
  const [giveaways, customers, participants, entries, pendingClaims, awaiting, riskEvents, perPrize, perDay, recentEntries, recentClaims, actions] =
    await Promise.all([
      Giveaway.find().sort({ startAt: -1 }),
      User.countDocuments({ role: 'user' }),
      Participation.distinct('user'),
      Participation.countDocuments(),
      PrizeClaim.countDocuments({ status: { $in: ['submitted', 'processing'] } }),
      PrizeClaim.countDocuments({ status: 'submitted' }),
      FraudEvent.countDocuments({ riskLevel: { $in: ['HIGH', 'CRITICAL'] } }),
      current ? Participation.aggregate([{ $match: { giveaway: current._id } }, { $group: { _id: '$prizeId', count: { $sum: 1 } } }]) : [],
      Participation.aggregate([
        { $match: { createdAt: { $gte: since } } },
        { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, count: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ]),
      Participation.find().sort({ createdAt: -1 }).limit(5).populate('user', 'userId name').populate('giveaway', 'title prizes'),
      PrizeClaim.find().sort({ createdAt: -1 }).limit(5).populate('user', 'userId name').populate('giveaway', 'title prizes'),
      withRefs(AuditLog.find({ actor: { $ne: null } }).sort({ createdAt: -1 }).limit(8)),
    ]);

  const count = (status) => giveaways.filter((g) => g.published !== false && g.getStatus() === status).length;
  res.json({
    totals: {
      customers,
      activeGiveaways: count('active'),
      upcomingGiveaways: count('upcoming'),
      endedGiveaways: count('ended'),
      participants: participants.length,
      entries,
      pendingClaims,
      claimsAwaitingVerification: awaiting,
      highRiskEvents: riskEvents,
    },
    entriesByPrize: current ? current.prizes.map((p) => ({ label: p.name, value: perPrize.find((x) => x._id === p.prizeId)?.count || 0 })) : [],
    entriesByDay: perDay.map((d) => ({ label: d._id, value: d.count })),
    currentTitle: current?.title || null,
    recentGiveaways: giveaways.slice(0, 5).map((g) => ({ ...formatGiveaway(g), published: g.published !== false })),
    recentEntries: recentEntries.map(entryRow),
    recentClaims: recentClaims.map(claimRow),
    recentActions: actions.map(activity),
  });
}

// GET /api/admin/giveaways
export async function listGiveaways(req, res) {
  const [list, counts] = await Promise.all([
    Giveaway.find().sort({ startAt: -1 }),
    Participation.aggregate([{ $group: { _id: '$giveaway', count: { $sum: 1 } } }]),
  ]);
  res.json({
    giveaways: list.map((g) => ({
      ...formatGiveaway(g),
      published: g.published !== false,
      entries: counts.find((c) => c._id.equals(g._id))?.count || 0,
      prizes: g.prizes.map(formatPrize),
    })),
  });
}

// PATCH /api/admin/giveaways/:id   body: { title?, startAt?, endAt?, prizes? }
export async function editGiveaway(req, res) {
  const giveaway = await byId(req.params.id);
  if (giveaway.published !== false && giveaway.getStatus() === 'ended') throw new ApiError(409, 'GIVEAWAY_LOCKED');
  const body = req.body || {};
  const hasEntries = Boolean(await Participation.exists({ giveaway: giveaway._id }));
  // once people can have paid, the fee, currency, winner count and prize list stay as they were
  const locked = hasEntries || (giveaway.published !== false && giveaway.getStatus() === 'active');

  if (body.title !== undefined) {
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    if (title.length < 3 || title.length > 80) throw new ApiError(400, 'VALIDATION_ERROR');
    giveaway.title = title;
  }
  const startAt = body.startAt === undefined ? giveaway.startAt : new Date(body.startAt);
  const endAt = body.endAt === undefined ? giveaway.endAt : new Date(body.endAt);
  const datesChanged = startAt.getTime() !== giveaway.startAt.getTime() || endAt.getTime() !== giveaway.endAt.getTime();
  if (datesChanged) {
    if (locked && startAt.getTime() !== giveaway.startAt.getTime()) throw new ApiError(409, 'GIVEAWAY_LOCKED');
    await checkWindow({ startAt, endAt, giveaway, publishing: giveaway.published !== false, started: locked });
    giveaway.startAt = startAt;
    giveaway.endAt = endAt;
  }

  if (body.prizes !== undefined) {
    const next = parsePrizes(body.prizes, giveaway.prizes);
    if (locked) {
      const frozen = ['entryFee', 'currency', 'winnerCount', 'type'];
      const same = next.length === giveaway.prizes.length && next.every((p) => {
        const old = giveaway.prizes.find((o) => o.prizeId === p.prizeId);
        return old && frozen.every((key) => old[key] === p[key]);
      });
      if (!same) throw new ApiError(409, 'GIVEAWAY_LOCKED');
    }
    giveaway.prizes = next;
  }

  await giveaway.save();
  await recordAdmin(req, 'GIVEAWAY_EDITED', { giveaway: giveaway._id, result: giveaway.giveawayId });
  res.json({ giveaway: formatGiveaway(giveaway) });
}

// POST /api/admin/giveaways/:id/publish
export async function publishGiveaway(req, res) {
  const giveaway = await byId(req.params.id);
  if (giveaway.published !== false) throw new ApiError(409, 'ALREADY_PUBLISHED');
  await checkWindow({ startAt: giveaway.startAt, endAt: giveaway.endAt, giveaway, publishing: true });
  giveaway.published = true;
  await giveaway.save();
  await recordAdmin(req, 'GIVEAWAY_PUBLISHED', { giveaway: giveaway._id, result: giveaway.giveawayId });
  res.json({ giveaway: formatGiveaway(giveaway) });
}

// GET /api/admin/participants?search=&status=&page=
export async function listParticipants(req, res) {
  const filter = { role: 'user' };
  const search = String(req.query.search || '').trim().slice(0, 40);
  if (search) {
    const pattern = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ userId: pattern }, { name: pattern }];
  }
  const { status } = req.query;
  if (status === 'blocked') filter.blocked = true;
  if (status === 'active') filter.blocked = false;
  if (status === 'entered') filter._id = { $in: await Participation.distinct('user') };
  if (status === 'flagged') filter._id = { $in: await FraudEvent.distinct('user') };

  const [users, total] = await Promise.all([paged(req, User.find(filter).sort({ userId: 1 })), User.countDocuments(filter)]);
  const ids = users.map((u) => u._id);
  const tally = (Model) => Model.aggregate([{ $match: { user: { $in: ids } } }, { $group: { _id: '$user', count: { $sum: 1 } } }]);
  const [entries, flags] = await Promise.all([tally(Participation), tally(FraudEvent)]);
  const of = (list, id) => list.find((x) => x._id.equals(id))?.count || 0;

  res.json({
    total,
    pageSize: PAGE,
    participants: users.map((u) => ({ ...member(u), blocked: u.blocked, joinedAt: u.createdAt, entries: of(entries, u._id), flags: of(flags, u._id) })),
  });
}

// GET /api/admin/participants/:userId   no email, phone or password data
export async function getParticipant(req, res) {
  const user = await User.findOne({ userId: req.params.userId, role: 'user' });
  if (!user) throw new ApiError(404, 'USER_NOT_FOUND');
  const own = { user: user._id };
  const [entries, transactions, claims, events] = await Promise.all([
    Participation.find(own).sort({ createdAt: -1 }).limit(50).populate('giveaway', 'title prizes'),
    EntryTransaction.find(own).sort({ createdAt: -1 }).limit(50).populate('giveaway', 'title prizes'),
    PrizeClaim.find(own).sort({ createdAt: -1 }).populate('giveaway', 'title prizes'),
    FraudEvent.find(own).sort({ createdAt: -1 }).limit(20),
  ]);
  res.json({
    participant: { ...member(user), blocked: user.blocked, balances: user.balances, joinedAt: user.createdAt },
    entries: entries.map((p) => entryRow({ ...p.toObject(), id: p.id, user, giveaway: p.giveaway })),
    transactions: transactions.map((t) => txRow(t, user)),
    claims: claims.map((c) => claimRow({ ...c.toObject(), id: c.id, user, giveaway: c.giveaway })),
    fraud: events.map((e) => ({ id: e.id, riskScore: e.riskScore, riskLevel: e.riskLevel, action: e.action, createdAt: e.createdAt })),
  });
}

// GET /api/admin/entries?giveaway=&page=
export async function listEntries(req, res) {
  const filter = await giveawayFilter(req);
  const [rows, total] = await Promise.all([
    paged(req, Participation.find(filter).sort({ createdAt: -1 })).populate('user', 'userId name').populate('giveaway', 'title prizes'),
    Participation.countDocuments(filter),
  ]);
  res.json({ total, pageSize: PAGE, entries: rows.map(entryRow) });
}

function txRow(t, user = t.user) {
  return {
    id: t.id,
    ...member(user),
    giveaway: t.giveaway?.title || '',
    prize: prizeName(t.giveaway, t.prizeId),
    type: t.type,
    amount: t.amount,
    currency: t.currency,
    balanceBefore: t.balanceBefore,
    balanceAfter: t.balanceAfter,
    status: t.status,
    createdAt: t.createdAt,
  };
}

// GET /api/admin/transactions?giveaway=&page=
export async function listTransactions(req, res) {
  const filter = await giveawayFilter(req);
  const [rows, total] = await Promise.all([
    paged(req, EntryTransaction.find(filter).sort({ createdAt: -1 })).populate('user', 'userId name').populate('giveaway', 'title prizes'),
    EntryTransaction.countDocuments(filter),
  ]);
  res.json({ total, pageSize: PAGE, transactions: rows.map((t) => txRow(t)) });
}

// GET /api/admin/winners?giveaway=
export async function listWinners(req, res) {
  const winners = await Winner.find(await giveawayFilter(req)).sort({ selectedAt: -1 }).limit(300)
    .populate('user', 'userId name blocked').populate('giveaway', 'giveawayId title prizes');
  res.json({
    winners: winners.map((w) => ({
      id: w.id,
      ...member(w.user),
      blocked: Boolean(w.user?.blocked),
      giveawayId: w.giveaway?.giveawayId,
      giveaway: w.giveaway?.title || '',
      prize: prizeName(w.giveaway, w.prizeId),
      selectedAt: w.selectedAt,
      verified: Boolean(w.verifiedAt),
      published: w.published !== false,
      disqualified: Boolean(w.disqualified),
    })),
  });
}

async function pendingWinner(req) {
  const winner = await Winner.findById(objectId(req.params.winnerId)).populate('user', 'userId blocked');
  if (!winner) throw new ApiError(404, 'NOT_FOUND');
  if (winner.published !== false) throw new ApiError(409, 'ALREADY_PUBLISHED');
  return winner;
}

// POST /api/admin/winners/:winnerId/verify   checks the entry and the account
export async function verifyWinner(req, res) {
  const winner = await pendingWinner(req);
  const entered = await Participation.exists({ user: winner.user._id, giveaway: winner.giveaway, prizeId: winner.prizeId });
  if (winner.disqualified || winner.user.blocked || !entered) throw new ApiError(409, 'WINNER_NOT_ELIGIBLE');
  winner.verifiedAt = new Date();
  await winner.save();
  await recordAdmin(req, 'WINNER_VERIFIED', { user: winner.user._id, giveaway: winner.giveaway, prizeId: winner.prizeId });
  res.json({ verified: true });
}

// POST /api/admin/giveaways/:id/verify-winners   same checks, for every winner still waiting
export async function verifyAllWinners(req, res) {
  const giveaway = await byId(req.params.id);
  const pending = await Winner.find({ giveaway: giveaway._id, published: false, disqualified: { $ne: true }, verifiedAt: null }).populate('user', 'blocked');
  const entries = await Participation.find({ giveaway: giveaway._id }, 'user prizeId');
  const entered = new Set(entries.map((e) => `${e.user}:${e.prizeId}`));
  const eligible = pending.filter((w) => w.user && !w.user.blocked && entered.has(`${w.user._id}:${w.prizeId}`));
  await Winner.updateMany({ _id: { $in: eligible.map((w) => w._id) } }, { verifiedAt: new Date() });
  await recordAdmin(req, 'WINNERS_VERIFIED', { giveaway: giveaway._id, result: `${eligible.length}_VERIFIED` });
  res.json({ verified: eligible.length, ineligible: pending.length - eligible.length });
}

// POST /api/admin/winners/:winnerId/disqualify   then run selection again to draw a replacement
export async function disqualifyWinner(req, res) {
  const winner = await pendingWinner(req);
  winner.disqualified = true;
  winner.verifiedAt = undefined;
  await winner.save();
  await recordAdmin(req, 'WINNER_DISQUALIFIED', { user: winner.user._id, giveaway: winner.giveaway, prizeId: winner.prizeId });
  res.json({ disqualified: true });
}

// POST /api/admin/giveaways/:id/publish-winners   all pending winners must be verified
export async function publishWinners(req, res) {
  const giveaway = await byId(req.params.id);
  const pending = await Winner.find({ giveaway: giveaway._id, published: false, disqualified: { $ne: true } }).populate('user', 'blocked');
  if (!pending.length) throw new ApiError(409, 'NOTHING_TO_PUBLISH');
  if (pending.some((w) => !w.verifiedAt || w.user?.blocked)) throw new ApiError(409, 'WINNERS_NOT_VERIFIED');
  await Winner.updateMany({ _id: { $in: pending.map((w) => w._id) } }, { published: true });
  await recordAdmin(req, 'WINNERS_PUBLISHED', { giveaway: giveaway._id, result: `${pending.length}_WINNERS` });
  res.json({ published: pending.length });
}

// GET /api/admin/claims?status=&page=
export async function listClaims(req, res) {
  const filter = ['submitted', 'processing', 'delivered', 'rejected'].includes(req.query.status) ? { status: req.query.status } : {};
  const [rows, total] = await Promise.all([
    paged(req, PrizeClaim.find(filter).sort({ createdAt: -1 })).populate('user', 'userId name').populate('giveaway', 'title prizes'),
    PrizeClaim.countDocuments(filter),
  ]);
  res.json({ total, pageSize: PAGE, claims: rows.map(claimRow) });
}

// GET /api/admin/claims/:claimId   full delivery details, so viewing is logged
export async function getClaim(req, res) {
  const claim = await PrizeClaim.findById(objectId(req.params.claimId))
    .populate('user', 'userId name blocked').populate('giveaway', 'title prizes').populate('notes.by', 'userId');
  if (!claim) throw new ApiError(404, 'NOT_FOUND');
  await recordAdmin(req, 'CLAIM_VIEWED', { user: claim.user?._id, giveaway: claim.giveaway?._id, prizeId: claim.prizeId });
  res.set('Cache-Control', 'no-store');
  res.json({
    claim: {
      ...claimRow(claim),
      blocked: Boolean(claim.user?.blocked),
      details: claim.details,
      notes: claim.notes.map((n) => ({ text: n.text, by: n.by?.userId || null, at: n.at })),
    },
  });
}

// POST /api/admin/claims/:claimId/notes   body: { text }
export async function addClaimNote(req, res) {
  const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
  if (!text || text.length > 500) throw new ApiError(400, 'VALIDATION_ERROR');
  const claim = await PrizeClaim.findByIdAndUpdate(objectId(req.params.claimId), { $push: { notes: { text, by: req.user._id } } });
  if (!claim) throw new ApiError(404, 'NOT_FOUND');
  await recordAdmin(req, 'CLAIM_NOTE_ADDED', { user: claim.user, giveaway: claim.giveaway, prizeId: claim.prizeId });
  res.status(201).json({ ok: true });
}

// GET /api/admin/fraud?level=&page=
export async function listFraud(req, res) {
  const filter = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].includes(req.query.level) ? { riskLevel: req.query.level } : {};
  const [rows, total] = await Promise.all([
    paged(req, FraudEvent.find(filter).sort({ createdAt: -1 }))
      .populate('user', 'userId name blocked').populate('giveaway', 'title prizes').populate('reviewedBy', 'userId'),
    FraudEvent.countDocuments(filter),
  ]);
  res.json({
    total,
    pageSize: PAGE,
    events: rows.map((e) => ({
      id: e.id,
      ...member(e.user),
      blocked: Boolean(e.user?.blocked),
      giveaway: e.giveaway?.title || '',
      riskScore: e.riskScore,
      riskLevel: e.riskLevel,
      action: e.action,
      reason: e.reason,
      ip: e.signals?.ip || null,
      device: e.deviceHash ? e.deviceHash.slice(0, 10) : null,
      reviewStatus: e.reviewStatus || 'open',
      reviewedBy: e.reviewedBy?.userId || null,
      createdAt: e.createdAt,
    })),
  });
}

// PATCH /api/admin/fraud/:eventId   body: { reviewStatus }   review only, never blocks anyone
export async function reviewFraud(req, res) {
  const { reviewStatus } = req.body || {};
  if (!['open', 'reviewed', 'dismissed', 'confirmed'].includes(reviewStatus)) throw new ApiError(400, 'VALIDATION_ERROR');
  const event = await FraudEvent.findByIdAndUpdate(objectId(req.params.eventId), { reviewStatus, reviewedBy: req.user._id, reviewedAt: new Date() });
  if (!event) throw new ApiError(404, 'NOT_FOUND');
  await recordAdmin(req, 'FRAUD_REVIEWED', { user: event.user, giveaway: event.giveaway, result: reviewStatus.toUpperCase() });
  res.json({ reviewStatus });
}

// GET /api/admin/audit?action=&page=
export async function listAudit(req, res) {
  const action = String(req.query.action || '').trim().toUpperCase();
  const filter = /^[A-Z_]{1,40}$/.test(action) ? { action } : {};
  const [rows, total, actions] = await Promise.all([
    withRefs(paged(req, AuditLog.find(filter).sort({ createdAt: -1 }))),
    AuditLog.countDocuments(filter),
    AuditLog.distinct('action'),
  ]);
  res.json({ total, pageSize: PAGE, actions: actions.sort(), logs: rows.map(activity) });
}

// GET /api/admin/settings
export async function getSettings(req, res) {
  const paused = await Setting.findOne({ key: 'joinsPaused' });
  res.json({ joinsPaused: paused?.value === true });
}

// PATCH /api/admin/settings   body: { joinsPaused }
export async function updateSettings(req, res) {
  const { joinsPaused } = req.body || {};
  if (typeof joinsPaused !== 'boolean') throw new ApiError(400, 'VALIDATION_ERROR');
  await Setting.updateOne({ key: 'joinsPaused' }, { value: joinsPaused }, { upsert: true });
  await recordAdmin(req, 'SETTINGS_UPDATED', { result: joinsPaused ? 'ENTRIES_PAUSED' : 'ENTRIES_OPEN' });
  res.json({ joinsPaused });
}
