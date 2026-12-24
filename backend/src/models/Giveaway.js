import mongoose from 'mongoose';

const prizeSchema = new mongoose.Schema({
  prizeId: { type: String, required: true }, // PRIZE-001
  slug: { type: String, required: true },
  position: String,
  name: { type: String, required: true },
  description: String,
  image: String,
  type: { type: String, enum: ['physical', 'gift_card', 'digital'], required: true },
  winnerCount: { type: Number, required: true, min: 1 },
  entryFee: { type: Number, required: true, min: 0 },
  currency: { type: String, enum: ['VE', 'SVE', 'TOKEN'], required: true },
  participants: { type: Number, default: 0 },
  highlights: [String],
});

const giveawaySchema = new mongoose.Schema(
  {
    giveawayId: { type: String, required: true, unique: true }, // GW-2026-12
    title: { type: String, required: true },
    startAt: { type: Date, required: true },
    endAt: { type: Date, required: true },
    prizes: [prizeSchema],
    // drafts are invisible to customers until an admin publishes them
    published: { type: Boolean, default: true },
    // see utils/draw.js. The seed is never returned by normal queries.
    drawSeed: { type: String, select: false },
    drawCommitment: String,
    drawCommittedAt: Date,
  },
  { timestamps: true },
);

// Status always comes from the server clock, never from the browser
giveawaySchema.methods.getStatus = function (now = new Date()) {
  if (now < this.startAt) return 'upcoming';
  if (now > this.endAt) return 'ended';
  return 'active';
};

export default mongoose.model('Giveaway', giveawaySchema);
