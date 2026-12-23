import mongoose from 'mongoose';

// Stand-in for the real VELOOP user + wallet. Only the fields the giveaway needs.
const userSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, unique: true }, // e.g. VE10025
    name: { type: String, required: true },
    email: { type: String, unique: true, sparse: true, lowercase: true, trim: true },
    phone: String,
    role: { type: String, enum: ['user', 'admin'], default: 'user' },
    blocked: { type: Boolean, default: false },
    passwordHash: { type: String, select: false },
    passwordChangedAt: Date, // sessions issued before this stop working
    balances: {
      VE: { type: Number, default: 0, min: 0 },
      SVE: { type: Number, default: 0, min: 0 },
      TOKEN: { type: Number, default: 0, min: 0 },
    },
  },
  { timestamps: true },
);

export default mongoose.model('User', userSchema);
