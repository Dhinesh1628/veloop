import mongoose from 'mongoose';

// One counter per limiter and visitor. MongoDB removes it after the window ends.
const rateHitSchema = new mongoose.Schema({ key: { type: String, unique: true }, count: Number, resetAt: Date });
rateHitSchema.index({ resetAt: 1 }, { expireAfterSeconds: 0 });

export default mongoose.model('RateHit', rateHitSchema);
