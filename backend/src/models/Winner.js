import mongoose from 'mongoose';

const winnerSchema = new mongoose.Schema(
  {
    giveaway: { type: mongoose.Schema.Types.ObjectId, ref: 'Giveaway', required: true },
    prizeId: { type: String, required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    selectionMethod: { type: String, default: 'random' },
    selectedAt: { type: Date, default: Date.now },
    // winners drawn from the portal stay hidden until verified and published
    published: { type: Boolean, default: true },
    verifiedAt: Date,
    disqualified: { type: Boolean, default: false },
  },
  { timestamps: true },
);

// A user can win a given prize only once
winnerSchema.index({ giveaway: 1, prizeId: 1, user: 1 }, { unique: true });

export default mongoose.model('Winner', winnerSchema);
