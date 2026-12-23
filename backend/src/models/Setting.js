import mongoose from 'mongoose';

// Platform switches an admin can change.
const settingSchema = new mongoose.Schema(
  { key: { type: String, required: true, unique: true }, value: mongoose.Schema.Types.Mixed },
  { timestamps: true },
);

export default mongoose.model('Setting', settingSchema);
