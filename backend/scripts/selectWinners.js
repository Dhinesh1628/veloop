// Admin script: pick winners for an ended giveaway.
//   npm run select-winners -- GW-2026-12
// Kept as a script instead of a public endpoint, so nobody can trigger it from the browser.
import mongoose from 'mongoose';
import { connectDB } from '../src/config/db.js';
import Giveaway from '../src/models/Giveaway.js';
import { selectWinners } from '../src/utils/selectWinners.js';

const giveawayId = process.argv[2];
if (!giveawayId) {
  console.log('Usage: npm run select-winners -- <giveawayId>');
  process.exit(1);
}

await connectDB();
const giveaway = await Giveaway.findOne({ giveawayId });
if (!giveaway) {
  console.log('Giveaway not found:', giveawayId);
} else {
  console.table(await selectWinners(giveaway));
}
await mongoose.disconnect();
