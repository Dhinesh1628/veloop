// A draw anyone can recheck.
// While entries are open the server publishes a fingerprint (SHA-256) of a secret seed.
// Winners are the entries with the lowest HMAC(seed, "prizeId:ticket"). After publishing,
// the seed is revealed: it must match the fingerprint and reproduce the same winners.
import { createHash, createHmac, randomBytes } from 'node:crypto';
import Giveaway from '../models/Giveaway.js';
import AuditLog from '../models/AuditLog.js';

export const fingerprint = (seed) => createHash('sha256').update(seed).digest('hex');
export const score = (seed, prizeId, ticket) => createHmac('sha256', seed).update(`${prizeId}:${ticket}`).digest('hex');

export function rank(seed, prizeId, tickets) {
  return tickets
    .map((ticket) => [score(seed, prizeId, ticket), ticket])
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([, ticket]) => ticket);
}

// Creates the seed once. Safe if two requests arrive together.
export async function ensureSeed(giveaway) {
  if (giveaway.drawCommitment) return giveaway;
  const seed = randomBytes(32).toString('hex');
  const { modifiedCount } = await Giveaway.updateOne(
    { _id: giveaway._id, drawCommitment: null },
    { drawSeed: seed, drawCommitment: fingerprint(seed), drawCommittedAt: new Date() },
  );
  if (modifiedCount) {
    await AuditLog.create({ action: 'DRAW_COMMITTED', giveaway: giveaway._id, result: fingerprint(seed) });
  }
  return Giveaway.findById(giveaway._id).select('+drawSeed');
}
