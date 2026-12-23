// Fills the database with demo data.
//   npm run seed            -> current giveaway is active
//   npm run seed -- --ended -> current giveaway has ended, winners selected (VE10025 wins the Apple Watch)
import mongoose from 'mongoose';
import { connectDB } from '../src/config/db.js';
import User from '../src/models/User.js';
import Giveaway from '../src/models/Giveaway.js';
import Participation from '../src/models/Participation.js';
import EntryTransaction from '../src/models/EntryTransaction.js';
import Winner from '../src/models/Winner.js';
import PrizeClaim from '../src/models/PrizeClaim.js';
import AuditLog from '../src/models/AuditLog.js';
import FraudEvent from '../src/models/FraudEvent.js';
import { hashPassword } from '../src/utils/password.js';
import { selectWinners } from '../src/utils/selectWinners.js';
import { prizes } from '../../src/data/giveawayData.js';

// password for every seeded account, for local demos only
export const DEMO_PASSWORD = 'demo1234';

const DAY = 24 * 60 * 60 * 1000;

export async function seed({ ended = false } = {}) {
  await Promise.all(
    [User, Giveaway, Participation, EntryTransaction, Winner, PrizeClaim, AuditLog, FraudEvent].map((m) => m.deleteMany({})),
  );
  await Promise.all([User, Giveaway, Participation, EntryTransaction, Winner, PrizeClaim, AuditLog, FraudEvent].map((m) => m.syncIndexes()));

  const passwordHash = hashPassword(DEMO_PASSWORD);
  const demo = await User.create({ passwordHash, userId: 'VE10025', name: 'Demo User', balances: { VE: 850, SVE: 1200, TOKEN: 1500 } });
  await User.create({ passwordHash, userId: 'VE20001', name: 'Low Balance User', balances: { VE: 120, SVE: 80, TOKEN: 300 } });
  // a deployed database should not keep the public demo password for the admin
  const adminHash = process.env.ADMIN_PASSWORD ? hashPassword(process.env.ADMIN_PASSWORD) : passwordHash;
  await User.create({ passwordHash: adminHash, userId: 'VE90001', name: 'Admin User', role: 'admin', balances: { VE: 1000, SVE: 1000, TOKEN: 2000 } });

  // other participants so there is someone to pick winners from
  const others = await User.insertMany(
    Array.from({ length: 220 }, (_, i) => ({
      passwordHash,
      userId: 'VE' + (30000 + i * 113),
      name: 'Member ' + (i + 1),
      balances: { VE: 1000, SVE: 1000, TOKEN: 5000 },
    })),
  );

  const now = Date.now();
  const toPrize = (p) => ({ ...p, prizeId: p.id, participants: 0 });

  const previous = await Giveaway.create({
    giveawayId: 'GW-2026-11',
    title: 'November Giveaway',
    startAt: new Date(now - 45 * DAY),
    endAt: new Date(now - 20 * DAY),
    prizes: prizes.map(toPrize),
  });

  const current = await Giveaway.create({
    giveawayId: 'GW-2026-12',
    title: 'December Giveaway',
    startAt: new Date(now - 4 * DAY),
    endAt: ended ? new Date(now - 60 * 1000) : new Date(now + 12 * DAY),
    prizes: prizes.map(toPrize),
  });

  for (const giveaway of [previous, current]) {
    let offset = 0; // one entry per member per giveaway, so each prize gets different members
    for (const prize of giveaway.prizes) {
      const entrants = others.slice(offset, offset + prize.winnerCount + 20);
      offset += entrants.length;
      await Participation.insertMany(
        entrants.map((u) => ({ user: u._id, giveaway: giveaway._id, prizeId: prize.prizeId, entryCurrency: prize.currency, entryAmount: prize.entryFee })),
      );
      prize.participants = entrants.length;
    }
    await giveaway.save();
  }

  await selectWinners(previous);

  if (ended) {
    // make the demo user a winner so the claim flow can be shown
    await Participation.create({ user: demo._id, giveaway: current._id, prizeId: 'PRIZE-002', entryCurrency: 'VE', entryAmount: 200 });
    await Winner.create({ giveaway: current._id, prizeId: 'PRIZE-002', user: demo._id });
    await selectWinners(current);
  }

  return { current: current.giveawayId, ended };
}

if (process.argv[1]?.endsWith('seed.js')) {
  await connectDB();
  const result = await seed({ ended: process.argv.includes('--ended') });
  console.log('Seeded', result);
  await mongoose.disconnect();
}
