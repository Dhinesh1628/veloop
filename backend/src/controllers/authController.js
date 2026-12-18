import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { ApiError } from '../utils/helpers.js';
import { checkPassword } from '../utils/password.js';

// Stand-in until the real VELOOP auth is available.
export async function login(req, res) {
  const { userId, password } = req.body || {};
  if (typeof userId !== 'string' || !/^VE\d{5}$/.test(userId) || typeof password !== 'string' || !password || password.length > 200) {
    throw new ApiError(400, 'VALIDATION_ERROR');
  }

  // same error for a wrong ID and a wrong password, so member IDs can't be guessed
  const user = await User.findOne({ userId }).select('+passwordHash');
  if (!user || !checkPassword(password, user.passwordHash)) throw new ApiError(401, 'INVALID_CREDENTIALS');
  if (user.blocked) throw new ApiError(403, 'ACCOUNT_BLOCKED');

  const token = jwt.sign({ sub: user.id }, process.env.JWT_SECRET, { expiresIn: '2h' });
  res.json({ token });
}
