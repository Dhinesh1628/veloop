import mongoose from 'mongoose';
import Giveaway from '../models/Giveaway.js';
import PrizeClaim from '../models/PrizeClaim.js';
import AuditLog from '../models/AuditLog.js';
import Winner from '../models/Winner.js';
import User from '../models/User.js';
import { ApiError, formatGiveaway } from '../utils/helpers.js';
import { selectWinners } from '../utils/selectWinners.js';
import { toCsv } from '../utils/csv.js';
import { findCurrentGiveaway, findNextGiveaway } from './giveawayController.js';

const VALID_CLAIM_STATUSES = ['submitted', 'processing', 'delivered'];

// GET /api/admin/overview
export async function getAdminOverview(req, res) {
  const giveaway = await findCurrentGiveaway();
  if (!giveaway) throw new ApiError(404, 'GIVEAWAY_NOT_FOUND');

  const [claims, logs, winnerCount] = await Promise.all([
    PrizeClaim.find({ giveaway: giveaway._id }).populate('user', 'userId name').sort({ createdAt: -1 }),
    AuditLog.find({ giveaway: giveaway._id }).populate('user', 'userId').sort({ createdAt: -1 }).limit(25),
    Winner.countDocuments({ giveaway: giveaway._id }),
  ]);

  const prizeNames = Object.fromEntries(giveaway.prizes.map((p) => [p.prizeId, p.name]));

  const formattedClaims = claims.map((c) => ({
    id: c.id,
    userId: c.user?.userId || 'Unknown',
    userName: c.user?.name || '',
    prizeId: c.prizeId,
    prizeName: prizeNames[c.prizeId] || c.prizeId,
    status: c.status,
    destination: c.details?.email ? c.details.email : `${c.details?.city || ''}, ${c.details?.state || ''}`,
    createdAt: c.createdAt,
  }));

  const formattedLogs = logs.map((l) => ({
    id: l.id,
    action: l.action,
    userId: l.user?.userId || null,
    prizeId: l.prizeId || null,
    amount: l.amount || null,
    currency: l.currency || null,
    result: l.result || null,
    riskLevel: l.riskLevel || null,
    riskScore: l.riskScore ?? null,
    createdAt: l.createdAt,
  }));

  res.json({
    giveaway: formatGiveaway(giveaway),
    winnerCount,
    claims: formattedClaims,
    logs: formattedLogs,
  });
}

// PATCH /api/admin/claims/:claimId/status
export async function updateClaimStatus(req, res) {
  if (!mongoose.isValidObjectId(req.params.claimId)) {
    throw new ApiError(400, 'VALIDATION_ERROR');
  }
  const { status } = req.body || {};
  if (!VALID_CLAIM_STATUSES.includes(status)) {
    throw new ApiError(400, 'VALIDATION_ERROR');
  }

  const claim = await PrizeClaim.findByIdAndUpdate(
    req.params.claimId,
    { status },
    { returnDocument: 'after' },
  );
  if (!claim) throw new ApiError(404, 'NOT_FOUND');

  await AuditLog.create({
    action: 'CLAIM_STATUS_UPDATED',
    user: req.user._id,
    giveaway: claim.giveaway,
    prizeId: claim.prizeId,
    result: status.toUpperCase(),
    ip: req.ip,
  });

  res.json({ id: claim.id, status: claim.status });
}

// POST /api/admin/giveaways/:id/end
export async function endGiveawayNow(req, res) {
  const giveaway = await Giveaway.findOne({ giveawayId: req.params.id });
  if (!giveaway) throw new ApiError(404, 'GIVEAWAY_NOT_FOUND');

  if (giveaway.getStatus() !== 'ended') {
    giveaway.endAt = new Date(Date.now() - 1000);
    await giveaway.save();
    await AuditLog.create({
      action: 'GIVEAWAY_ENDED_ADMIN',
      user: req.user._id,
      giveaway: giveaway._id,
      result: 'ENDED',
      ip: req.ip,
    });
  }

  res.json({ giveaway: formatGiveaway(giveaway) });
}

// POST /api/admin/giveaways/:id/select-winners
export async function triggerSelectWinners(req, res) {
  const giveaway = await Giveaway.findOne({ giveawayId: req.params.id });
  if (!giveaway) throw new ApiError(404, 'GIVEAWAY_NOT_FOUND');
  if (giveaway.getStatus() !== 'ended') throw new ApiError(400, 'GIVEAWAY_NOT_ACTIVE');

  const summary = await selectWinners(giveaway);
  res.json({ summary });
}

// GET /api/admin/members?search=VE10
// Blocked members first, then matches by member ID.
export async function listMembers(req, res) {
  const search = String(req.query.search || '').trim().toUpperCase();
  if (search && !/^[VE\d]{1,7}$/.test(search)) return res.json({ members: [] });

  const filter = search ? { userId: { $regex: '^' + search } } : {};
  const members = await User.find(filter).sort({ blocked: -1, userId: 1 }).limit(10);
  res.json({
    members: members.map((u) => ({ userId: u.userId, name: u.name, role: u.role, blocked: u.blocked })),
  });
}

// PATCH /api/admin/members/:userId/block   body: { blocked: true | false }
export async function setMemberBlocked(req, res) {
  const { blocked } = req.body || {};
  if (typeof blocked !== 'boolean') throw new ApiError(400, 'VALIDATION_ERROR');

  const member = await User.findOne({ userId: req.params.userId });
  if (!member) throw new ApiError(404, 'USER_NOT_FOUND');
  if (member.role === 'admin') throw new ApiError(400, 'CANNOT_BLOCK_ADMIN');

  member.blocked = blocked;
  await member.save();

  const giveaway = await findCurrentGiveaway();
  await AuditLog.create({
    action: blocked ? 'MEMBER_BLOCKED' : 'MEMBER_UNBLOCKED',
    user: req.user._id,
    giveaway: giveaway?._id,
    result: `${blocked ? 'BLOCKED' : 'UNBLOCKED'}_${member.userId}`,
    ip: req.ip,
  });

  res.json({ userId: member.userId, blocked: member.blocked });
}

// GET /api/admin/claims/export
// Full delivery details for the fulfilment team, so it is admin only and logged.
export async function exportClaims(req, res) {
  const giveaway = await findCurrentGiveaway();
  if (!giveaway) throw new ApiError(404, 'GIVEAWAY_NOT_FOUND');

  const claims = await PrizeClaim.find({ giveaway: giveaway._id }).populate('user', 'userId').sort({ createdAt: 1 });
  const fields = ['fullName', 'phone', 'email', 'address', 'city', 'state', 'pin'];
  const rows = claims.map((c) => [
    c.user?.userId,
    giveaway.prizes.find((p) => p.prizeId === c.prizeId)?.name || c.prizeId,
    c.status,
    ...fields.map((f) => c.details?.[f]),
  ]);

  await AuditLog.create({ action: 'CLAIMS_EXPORTED', user: req.user._id, giveaway: giveaway._id, result: `${rows.length}_ROWS`, ip: req.ip });

  res.set('Cache-Control', 'no-store');
  res.attachment(`claims-${giveaway.giveawayId}.csv`);
  res.send(toCsv(['memberId', 'prize', 'status', ...fields], rows));
}

const DAY = 24 * 60 * 60 * 1000;
// winners have 7 days to claim, so the next giveaway must not replace this one before then
const CLAIM_DAYS = 7;

// POST /api/admin/giveaways   body: { title, startAt, durationDays }
// Schedules the next giveaway with the same prizes as the latest one.
export async function scheduleGiveaway(req, res) {
  const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
  const startAt = new Date(req.body?.startAt);
  const days = req.body?.durationDays;
  if (title.length < 3 || title.length > 80 || !Number.isInteger(days) || days < 1 || days > 60 || Number.isNaN(startAt.getTime())) {
    throw new ApiError(400, 'VALIDATION_ERROR');
  }

  if (await findNextGiveaway()) throw new ApiError(409, 'NEXT_ALREADY_SCHEDULED');
  const current = await findCurrentGiveaway();
  if (!current) throw new ApiError(404, 'GIVEAWAY_NOT_FOUND');
  const earliest = Math.max(current.endAt.getTime() + CLAIM_DAYS * DAY, Date.now());
  if (startAt.getTime() < earliest) throw new ApiError(400, 'START_TOO_EARLY', { earliest: new Date(earliest) });

  const base = `GW-${startAt.toISOString().slice(0, 7)}`;
  const taken = await Giveaway.countDocuments({ giveawayId: { $regex: '^' + base } });
  const giveaway = await Giveaway.create({
    giveawayId: taken ? `${base}-${taken + 1}` : base,
    title,
    startAt,
    endAt: new Date(startAt.getTime() + days * DAY),
    prizes: current.prizes.map((p) => {
      const { _id, participants: _count, ...prize } = p.toObject();
      return prize;
    }),
  });

  await AuditLog.create({ action: 'GIVEAWAY_SCHEDULED', user: req.user._id, giveaway: giveaway._id, result: giveaway.giveawayId, ip: req.ip });
  res.status(201).json({ id: giveaway.giveawayId, title, startDate: giveaway.startAt, endDate: giveaway.endAt });
}
