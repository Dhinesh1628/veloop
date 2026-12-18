import mongoose from 'mongoose';

const entryTransactionSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    giveaway: { type: mongoose.Schema.Types.ObjectId, ref: 'Giveaway', required: true },
    prizeId: { type: String, required: true },
    type: { type: String, enum: ['ENTRY_FEE', 'REVERSAL'], default: 'ENTRY_FEE' },
    currency: { type: String, required: true },
    amount: { type: Number, required: true },
    balanceBefore: Number,
    balanceAfter: Number,
    status: { type: String, enum: ['PENDING', 'SUCCESS', 'FAILED', 'REVERSED'], default: 'SUCCESS' },
    idempotencyKey: String,
  },
  { timestamps: true },
);

// Same key from the same user for the same giveaway & prize = same request, so it can't be charged twice
entryTransactionSchema.index(
  { user: 1, giveaway: 1, prizeId: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } },
);

export default mongoose.model('EntryTransaction', entryTransactionSchema);
