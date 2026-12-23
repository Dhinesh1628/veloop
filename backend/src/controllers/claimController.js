import Giveaway from '../models/Giveaway.js';
import Winner from '../models/Winner.js';
import PrizeClaim from '../models/PrizeClaim.js';
import AuditLog from '../models/AuditLog.js';
import { ApiError } from '../utils/helpers.js';

const CLAIM_WINDOW = 7 * 24 * 60 * 60 * 1000;
const SHOWN = { published: { $ne: false }, disqualified: { $ne: true } };
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// The prize type stored on the server decides which fields are required
const requiredFields = {
  physical: {
    fullName: /^.{3,100}$/,
    phone: /^[6-9]\d{9}$/,
    address: /^.{10,300}$/,
    city: /^.{2,60}$/,
    state: /^.{2,60}$/,
    pin: /^\d{6}$/,
  },
  gift_card: { email: EMAIL },
  digital: { email: EMAIL },
};

// POST /api/giveaways/:id/claim   body: { details, prizeId? }
export async function submitClaim(req, res) {
  const giveaway = await Giveaway.findOne({ giveawayId: req.params.id, published: { $ne: false } });
  if (!giveaway) throw new ApiError(404, 'GIVEAWAY_NOT_FOUND');
  if (giveaway.getStatus() !== 'ended') throw new ApiError(403, 'CLAIM_NOT_ALLOWED');

  const requestedPrizeId = typeof req.body?.prizeId === 'string' && req.body.prizeId.trim() ? req.body.prizeId.trim() : null;

  // the winner record is looked up for the logged in user, not taken from the request
  let winner;
  if (requestedPrizeId) {
    winner = await Winner.findOne({ giveaway: giveaway._id, user: req.user._id, prizeId: requestedPrizeId, ...SHOWN });
  } else {
    const winners = await Winner.find({ giveaway: giveaway._id, user: req.user._id, ...SHOWN }).sort({ createdAt: 1 });
    if (winners.length === 1) {
      winner = winners[0];
    } else if (winners.length > 1) {
      const existingClaims = await PrizeClaim.find({ giveaway: giveaway._id, user: req.user._id }).select('winner');
      const claimedIds = new Set(existingClaims.map((c) => String(c.winner)));
      winner = winners.find((w) => !claimedIds.has(String(w._id))) || winners[0];
    }
  }
  if (!winner) throw new ApiError(403, 'CLAIM_NOT_ALLOWED');
  if (Date.now() > giveaway.endAt.getTime() + CLAIM_WINDOW) throw new ApiError(410, 'CLAIM_EXPIRED');

  const prize = giveaway.prizes.find((p) => p.prizeId === winner.prizeId);
  const rules = prize ? requiredFields[prize.type] : null;
  if (!rules) throw new ApiError(404, 'PRIZE_NOT_FOUND');
  const input = req.body?.details || {};
  const details = {};
  const invalid = [];

  // only keep the fields this prize type needs, ignore anything extra
  for (const [field, pattern] of Object.entries(rules)) {
    const value = typeof input[field] === 'string' ? input[field].trim() : '';
    if (!pattern.test(value)) invalid.push(field);
    details[field] = value;
  }
  if (invalid.length) throw new ApiError(422, 'VALIDATION_ERROR', { fields: invalid });

  try {
    const claim = await PrizeClaim.create({ winner: winner._id, user: req.user._id, giveaway: giveaway._id, prizeId: prize.prizeId, details });
    await AuditLog.create({ action: 'CLAIM_SUBMITTED', user: req.user._id, giveaway: giveaway._id, prizeId: prize.prizeId, ip: req.ip });
    res.status(201).json({ status: claim.status });
  } catch (err) {
    if (err.code === 11000) throw new ApiError(409, 'CLAIM_ALREADY_SUBMITTED');
    throw err;
  }
}
