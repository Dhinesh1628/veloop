import Giveaway from '../models/Giveaway.js';
import Participation from '../models/Participation.js';
import Winner from '../models/Winner.js';
import { ApiError } from '../utils/helpers.js';
import { rank } from '../utils/draw.js';

// GET /api/giveaways/:id/draw   public. Tickets are entry numbers, not member IDs.
export async function getDraw(req, res) {
  const giveaway = await Giveaway.findOne({ giveawayId: req.params.id, published: { $ne: false } }).select('+drawSeed');
  if (!giveaway || giveaway.getStatus() === 'upcoming') throw new ApiError(404, 'GIVEAWAY_NOT_FOUND');

  const base = {
    title: giveaway.title,
    endDate: giveaway.endAt,
    commitment: giveaway.drawCommitment || null,
    committedAt: giveaway.drawCommittedAt || null,
    committedBeforeClose: Boolean(giveaway.drawCommittedAt && giveaway.drawCommittedAt < giveaway.endAt),
    revealed: false,
  };

  // the seed stays secret until every drawn winner has been published
  const winners = await Winner.find({ giveaway: giveaway._id, disqualified: { $ne: true } });
  const done = giveaway.getStatus() === 'ended' && winners.length && winners.every((w) => w.published !== false);
  if (!done || !giveaway.drawSeed) return res.json(base);

  const entries = await Participation.find({ giveaway: giveaway._id }, 'user prizeId').sort({ _id: 1 });
  const prizes = giveaway.prizes.map((prize) => {
    const own = entries.filter((e) => e.prizeId === prize.prizeId);
    const tickets = own.map((e) => e.id);
    const won = new Set(winners.filter((w) => w.prizeId === prize.prizeId).map((w) => String(w.user)));
    const winning = own.filter((e) => won.has(String(e.user))).map((e) => e.id);
    // entries drawn ahead of a winner but passed over (blocked or disqualified accounts)
    const order = rank(giveaway.drawSeed, prize.prizeId, tickets);
    const last = Math.max(-1, ...winning.map((t) => order.indexOf(t)));
    const skipped = order.slice(0, last + 1).filter((t) => !winning.includes(t));
    return { prizeId: prize.prizeId, name: prize.name, winnerCount: prize.winnerCount, tickets, winners: winning, skipped };
  });
  res.json({ ...base, revealed: true, seed: giveaway.drawSeed, prizes });
}
