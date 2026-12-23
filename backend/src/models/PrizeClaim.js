import mongoose from 'mongoose';

// Claim details are private: never returned in public endpoints
const prizeClaimSchema = new mongoose.Schema(
  {
    winner: { type: mongoose.Schema.Types.ObjectId, ref: 'Winner', required: true, unique: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    giveaway: { type: mongoose.Schema.Types.ObjectId, ref: 'Giveaway', required: true },
    prizeId: { type: String, required: true },
    details: { type: Object, required: true },
    status: { type: String, enum: ['submitted', 'processing', 'delivered', 'rejected'], default: 'submitted' },
    // internal notes, never sent to the customer
    notes: [{ text: String, by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, at: { type: Date, default: Date.now } }],
  },
  { timestamps: true },
);

export default mongoose.model('PrizeClaim', prizeClaimSchema);
