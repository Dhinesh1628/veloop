import mongoose from 'mongoose';

const participationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    giveaway: { type: mongoose.Schema.Types.ObjectId, ref: 'Giveaway', required: true },
    prizeId: { type: String, required: true },
    entryCurrency: String,
    entryAmount: Number,
    transaction: { type: mongoose.Schema.Types.ObjectId, ref: 'EntryTransaction' },
  },
  { timestamps: true },
);

// One entry per user per prize per giveaway. The database enforces it,
// so two requests at the same time can't both get through.
participationSchema.index({ user: 1, giveaway: 1, prizeId: 1 }, { unique: true });

export default mongoose.model('Participation', participationSchema);
