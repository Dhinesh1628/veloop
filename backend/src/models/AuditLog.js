import mongoose from 'mongoose';

const auditLogSchema = new mongoose.Schema(
  {
    action: { type: String, required: true }, // JOIN_GIVEAWAY, JOIN_REJECTED, CLAIM_SUBMITTED, CLAIM_STATUS_UPDATED, WINNER_SELECTED
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, // the admin who did it
    giveaway: { type: mongoose.Schema.Types.ObjectId, ref: 'Giveaway' },
    prizeId: String,
    amount: Number,
    currency: String,
    result: String,
    ip: String,
    deviceId: String,
    requestId: String,
    riskScore: Number,
    riskLevel: String,
  },
  { timestamps: true },
);

export default mongoose.model('AuditLog', auditLogSchema);
