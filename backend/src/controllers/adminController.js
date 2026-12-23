import mongoose from 'mongoose';
import Giveaway from '../models/Giveaway.js';
import PrizeClaim from '../models/PrizeClaim.js';
import AuditLog from '../models/AuditLog.js';
import Winner from '../models/Winner.js';
import User from '../models/User.js';
import { ApiError, formatGiveaway } from '../utils/helpers.js';
import { selectWinners } from '../utils/selectWinners.js';
import { toCsv } from '../utils/csv.js';
import { recordAdmin } from '../utils/audit.js';
import { checkWindow, parsePrizes, CLAIM_DAYS } from '../utils/giveawayRules.js';
import { findCurrentGiveaway, findNextGiveaway } from './giveawayController.js';

const VALID_CLAIM_STATUSES = ['submitted', 'processing', 'delivered', 'rejected'];
const FINAL = ['delivered', 'rejected'];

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

  const note = typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 500) : '';
  // a rejection must say why
  if (status === 'rejected' && !note) throw new ApiError(400, 'VALIDATION_ERROR');

  const claim = await PrizeClaim.findById(req.params.claimId);
  if (!claim) throw new ApiError(404, 'NOT_FOUND');
  if (FINAL.includes(claim.status)) throw new ApiError(409, 'CLAIM_CLOSED');

  claim.status = status;
  if (note) claim.notes.push({ text: note, by: req.user._id });
  await claim.save();

  const action = { processing: 'CLAIM_APPROVED', rejected: 'CLAIM_REJECTED' }[status] || 'CLAIM_STATUS_UPDATED';
  await recordAdmin(req, action, { user: claim.user, giveaway: claim.giveaway, prizeId: claim.prizeId, result: status.toUpperCase() });

  res.json({ id: claim.id, status: claim.status });
}

// POST /api/admin/giveaways/:id/end
export async function endGiveawayNow(req, res) {
  const giveaway = await Giveaway.findOne({ giveawayId: req.params.id });
  if (!giveaway) throw new ApiError(404, 'GIVEAWAY_NOT_FOUND');

  if (giveaway.published === false) throw new ApiError(409, 'NOT_PUBLISHED');
  if (giveaway.getStatus() !== 'ended') {
    giveaway.endAt = new Date(Date.now() - 1000);
    await giveaway.save();
    await recordAdmin(req, 'GIVEAWAY_ENDED_ADMIN', { giveaway: giveaway._id, result: 'ENDED' });
  }

  res.json({ giveaway: formatGiveaway(giveaway) });
}

// POST /api/admin/giveaways/:id/select-winners
export async function triggerSelectWinners(req, res) {
  const giveaway = await Giveaway.findOne({ giveawayId: req.params.id });
  if (!giveaway) throw new ApiError(404, 'GIVEAWAY_NOT_FOUND');
  if (giveaway.getStatus() !== 'ended') throw new ApiError(400, 'GIVEAWAY_NOT_ACTIVE');

  // drawn winners stay private until verified and published
  const summary = await selectWinners(giveaway, { published: false });
  const added = summary.reduce((sum, item) => sum + item.added, 0);
  await recordAdmin(req, 'WINNER_SELECTION_RUN', { giveaway: giveaway._id, result: `${added}_ADDED` });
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

  await recordAdmin(req, blocked ? 'MEMBER_BLOCKED' : 'MEMBER_UNBLOCKED', { user: member._id, result: member.userId });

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

  await recordAdmin(req, 'CLAIMS_EXPORTED', { giveaway: giveaway._id, result: `${rows.length}_ROWS` });

  res.set('Cache-Control', 'no-store');
  res.attachment(`claims-${giveaway.giveawayId}.csv`);
  res.send(toCsv(['memberId', 'prize', 'status', ...fields], rows));
}

const DAY = 24 * 60 * 60 * 1000;

// POST /api/admin/giveaways   body: { title, startAt, durationDays | endAt, prizes?, draft? }
// Without prizes it reuses the latest giveaway's. A draft can be edited before publishing.
export async function scheduleGiveaway(req, res) {
  const body = req.body || {};
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const startAt = new Date(body.startAt);
  const days = body.durationDays;
  const draft = body.draft === true;
  const endAt = body.endAt === undefined ? new Date(startAt.getTime() + days * DAY) : new Date(body.endAt);
  const badDays = body.endAt === undefined && (!Number.isInteger(days) || days < 1 || days > 60);
  if (title.length < 3 || title.length > 80 || badDays || Number.isNaN(startAt.getTime()) || Number.isNaN(endAt.getTime())) {
    throw new ApiError(400, 'VALIDATION_ERROR');
  }

  if (!draft && (await findNextGiveaway())) throw new ApiError(409, 'NEXT_ALREADY_SCHEDULED');
  const current = await findCurrentGiveaway();
  if (!draft && current) {
    // winners have CLAIM_DAYS to claim, so the next one must not replace this one before then
    const earliest = Math.max(current.endAt.getTime() + CLAIM_DAYS * DAY, Date.now());
    if (startAt.getTime() < earliest) throw new ApiError(400, 'START_TOO_EARLY', { earliest: new Date(earliest) });
  }
  await checkWindow({ startAt, endAt, publishing: !draft });

  let prizes;
  if (body.prizes !== undefined) prizes = parsePrizes(body.prizes);
  else if (current) {
    prizes = current.prizes.map((p) => {
      const { _id, participants: _count, ...prize } = p.toObject();
      return prize;
    });
  } else throw new ApiError(400, 'VALIDATION_ERROR');

  const base = `GW-${startAt.toISOString().slice(0, 7)}`;
  const taken = await Giveaway.countDocuments({ giveawayId: { $regex: '^' + base } });
  const giveaway = await Giveaway.create({
    giveawayId: taken ? `${base}-${taken + 1}` : base,
    title,
    startAt,
    endAt,
    prizes,
    published: !draft,
  });

  await recordAdmin(req, draft ? 'GIVEAWAY_CREATED' : 'GIVEAWAY_SCHEDULED', { giveaway: giveaway._id, result: giveaway.giveawayId });
  res.status(201).json({ id: giveaway.giveawayId, title, startDate: giveaway.startAt, endDate: giveaway.endAt, published: !draft });
}
