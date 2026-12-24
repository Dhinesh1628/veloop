import Giveaway from '../models/Giveaway.js';
import Participation from '../models/Participation.js';
import EntryTransaction from '../models/EntryTransaction.js';
import Winner from '../models/Winner.js';
import PrizeClaim from '../models/PrizeClaim.js';
import { ApiError, formatGiveaway, formatPrize, maskUserId } from '../utils/helpers.js';
import { ensureSeed } from '../utils/draw.js';

// drafts stay private, and only published winners are shown
const LIVE = { published: { $ne: false } };
const SHOWN = { published: { $ne: false }, disqualified: { $ne: true } };

export async function findCurrentGiveaway() {
  // the latest giveaway that has started is the current one
  return Giveaway.findOne({ startAt: { $lte: new Date() }, ...LIVE }).sort({ startAt: -1 });
}

export async function findNextGiveaway() {
  return Giveaway.findOne({ startAt: { $gt: new Date() }, ...LIVE }).sort({ startAt: 1 });
}

async function findGiveaway(giveawayId) {
  const giveaway = await Giveaway.findOne({ giveawayId, ...LIVE });
  if (!giveaway) throw new ApiError(404, 'GIVEAWAY_NOT_FOUND');
  return giveaway;
}

// GET /api/giveaways/current
export async function getCurrent(req, res) {
  const [giveaway, next] = await Promise.all([findCurrentGiveaway(), findNextGiveaway()]);
  // publish the draw fingerprint as soon as people can see an open giveaway
  if (giveaway?.getStatus() === 'active') await ensureSeed(giveaway);
  // only the date of the next one is public, its prizes stay private until it starts
  res.json({
    giveaway: giveaway ? formatGiveaway(giveaway) : null,
    prizes: giveaway ? giveaway.prizes.map(formatPrize) : [],
    nextStartDate: next?.startAt || null,
  });
}

// GET /api/giveaways/:id/winners
// Empty until the giveaway has ended. IDs are masked, except the logged in user's own ID.
export async function getWinners(req, res) {
  const giveaway = await findGiveaway(req.params.id);
  if (giveaway.getStatus() !== 'ended') return res.json({ announced: false, winners: {} });

  const winners = await Winner.find({ giveaway: giveaway._id, ...SHOWN }).populate('user', 'userId');
  const byPrize = {};
  for (const w of winners) {
    const isMe = req.user && w.user._id.equals(req.user._id);
    (byPrize[w.prizeId] ||= []).push(isMe ? w.user.userId : maskUserId(w.user.userId));
  }
  res.json({ announced: winners.length > 0, winners: byPrize });
}

// GET /api/giveaways/previous
export async function getPrevious(req, res) {
  const ended = await Giveaway.find({ endAt: { $lt: new Date() }, ...LIVE }).sort({ endAt: -1 }).limit(5);
  const current = await findCurrentGiveaway();
  const list = [];

  for (const giveaway of ended) {
    if (current && giveaway._id.equals(current._id)) continue; // current winners are in the Winners tab
    const winners = await Winner.find({ giveaway: giveaway._id, ...SHOWN }).populate('user', 'userId');
    for (const w of winners) {
      const prize = giveaway.prizes.find((p) => p.prizeId === w.prizeId);
      list.push({
        userId: maskUserId(w.user.userId),
        prize: prize?.name,
        category: prize?.type,
        status: 'Winner',
        giveaway: giveaway.title,
        date: giveaway.endAt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }),
      });
    }
  }
  res.json({ winners: list });
}

// GET /api/me
export async function getMe(req, res) {
  const user = req.user;
  const giveaway = await findCurrentGiveaway();
  let joined = [];
  let claim = null;
  let claims = [];

  if (giveaway) {
    const entries = await Participation.find({ user: user._id, giveaway: giveaway._id });
    joined = entries.map((e) => e.prizeId);

    const savedClaims = await PrizeClaim.find({ user: user._id, giveaway: giveaway._id }).sort({ createdAt: 1 });
    claims = savedClaims.map((saved) => {
      // only the user's own claim, and only a short summary of where it goes
      const d = saved.details;
      return {
        prizeId: saved.prizeId,
        status: saved.status,
        destination: d.email ? { email: d.email } : { city: d.city, state: d.state },
      };
    });
    if (claims.length > 0) {
      claim = { status: claims[0].status, destination: claims[0].destination };
    }
  }

  res.json({
    user: { userId: user.userId, name: user.name, role: user.role, balances: user.balances },
    joined,
    claim,
    claims,
  });
}

// GET /api/me/history
export async function getMyHistory(req, res) {
  const txs = await EntryTransaction.find({ user: req.user._id })
    .populate('giveaway', 'giveawayId title prizes')
    .sort({ createdAt: -1 })
    .limit(30);
  // the ticket number is what the public draw record lists
  const mine = await Participation.find({ user: req.user._id }, 'giveaway');
  const ticketFor = (id) => mine.find((p) => String(p.giveaway) === String(id))?.id || null;

  const entries = txs.map((tx) => {
    const prize = tx.giveaway?.prizes?.find((p) => p.prizeId === tx.prizeId);
    return {
      id: tx.id,
      ticket: ticketFor(tx.giveaway?._id),
      giveawayId: tx.giveaway?.giveawayId || null,
      giveawayTitle: tx.giveaway?.title || 'Giveaway',
      prizeId: tx.prizeId,
      prizeName: prize?.name || tx.prizeId,
      currency: tx.currency,
      amount: tx.amount,
      balanceBefore: tx.balanceBefore,
      balanceAfter: tx.balanceAfter,
      status: tx.status,
      createdAt: tx.createdAt,
    };
  });

  res.json({ entries });
}

// GET /api/giveaways/:id
export async function getGiveaway(req, res) {
  const giveaway = await findGiveaway(req.params.id);
  // upcoming giveaways stay private until they start
  if (giveaway.getStatus() === 'upcoming') throw new ApiError(404, 'GIVEAWAY_NOT_FOUND');
  const current = await findCurrentGiveaway();
  const formatted = formatGiveaway(giveaway);
  // an ended giveaway that a newer one has replaced
  if (formatted.status === 'ended' && !giveaway._id.equals(current?._id)) formatted.status = 'archived';
  res.json({ giveaway: formatted, prizes: giveaway.prizes.map(formatPrize) });
}

// GET /api/giveaways/:id/my-status
export async function getMyStatus(req, res) {
  const giveaway = await findGiveaway(req.params.id);
  const entries = await Participation.find({ user: req.user._id, giveaway: giveaway._id });
  res.json({ status: giveaway.getStatus(), joined: entries.map((e) => e.prizeId) });
}

// GET /api/giveaways/:id/my-claim   only the caller's own claim status, no private details
export async function getMyClaim(req, res) {
  const giveaway = await findGiveaway(req.params.id);
  const claims = await PrizeClaim.find({ user: req.user._id, giveaway: giveaway._id });
  res.json({ claims: claims.map((c) => ({ prizeId: c.prizeId, status: c.status })) });
}

// GET /api/giveaways   titles and dates only; prizes of upcoming ones stay private
export async function listPublic(req, res) {
  const all = await Giveaway.find(LIVE).sort({ startAt: -1 }).limit(12);
  res.json({ giveaways: all.map(formatGiveaway) });
}

// PATCH /api/me   body: { name }   only the name can be changed here
export async function updateMe(req, res) {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  if (name.length < 2 || name.length > 60) throw new ApiError(400, 'VALIDATION_ERROR');
  req.user.name = name;
  await req.user.save();
  res.json({ name });
}
