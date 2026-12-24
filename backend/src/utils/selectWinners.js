import Participation from '../models/Participation.js';
import Winner from '../models/Winner.js';
import AuditLog from '../models/AuditLog.js';
import User from '../models/User.js';
import { ensureSeed, rank } from './draw.js';

const activeSelections = new Map();

async function runSelection(giveaway, published) {
  if (giveaway.getStatus() !== 'ended') {
    throw new Error('Winners can only be selected after the giveaway ends');
  }

  const blockedIds = await User.find({ blocked: true }).distinct('_id');
  await ensureSeed(giveaway);
  const { drawSeed } = await giveaway.constructor.findById(giveaway._id).select('+drawSeed');
  const summary = [];
  for (const prize of giveaway.prizes) {
    const existing = await Winner.find({ giveaway: giveaway._id, prizeId: prize.prizeId });
    const needed = prize.winnerCount - existing.filter((w) => !w.disqualified).length;
    if (needed <= 0) {
      summary.push({ prize: prize.name, added: 0 });
      continue;
    }

    const excluded = [...existing.map((w) => w.user), ...blockedIds];
    const eligible = await Participation.find({ giveaway: giveaway._id, prizeId: prize.prizeId, user: { $nin: excluded } });
    // the order is fixed by the committed seed, not chosen at draw time
    const byTicket = new Map(eligible.map((p) => [p.id, p]));
    const picked = rank(drawSeed, prize.prizeId, [...byTicket.keys()]).slice(0, needed).map((t) => byTicket.get(t));

    let added = 0;
    for (const p of picked) {
      try {
        await Winner.create({ giveaway: giveaway._id, prizeId: prize.prizeId, user: p.user, published });
        await AuditLog.create({ action: 'WINNER_SELECTED', user: p.user, giveaway: giveaway._id, prizeId: prize.prizeId });
        added += 1;
      } catch (err) {
        if (err.code !== 11000) throw err;
      }
    }
    summary.push({ prize: prize.name, added });
  }
  return summary;
}

// Picks winners from participations in the order set by the draw seed, up to each prize's winnerCount.
// Safe to run twice or concurrently: prizes that already have enough winners are skipped.
export async function selectWinners(giveaway, { published = true } = {}) {
  const key = String(giveaway._id);
  const prev = activeSelections.get(key) || Promise.resolve();
  const current = prev.then(() => runSelection(giveaway, published));
  activeSelections.set(key, current.catch(() => {}));
  try {
    return await current;
  } finally {
    if (activeSelections.get(key) === current) {
      activeSelections.delete(key);
    }
  }
}
