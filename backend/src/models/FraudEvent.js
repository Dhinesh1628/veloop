import mongoose from 'mongoose';

// One row per blocked or flagged join attempt, for later review.
const fraudEventSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    giveaway: { type: mongoose.Schema.Types.ObjectId, ref: 'Giveaway', required: true },
    prizeId: String,
    deviceHash: String,
    riskScore: Number,
    riskLevel: String,
    reason: String,
    signals: Object,
    action: { type: String, enum: ['FLAGGED', 'BLOCKED'], required: true },
  },
  { timestamps: true },
);

export default mongoose.model('FraudEvent', fraudEventSchema);
