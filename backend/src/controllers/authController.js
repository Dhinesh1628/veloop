import jwt from 'jsonwebtoken';
import { randomInt } from 'node:crypto';
import User from '../models/User.js';
import { ApiError } from '../utils/helpers.js';
import { checkPassword, hashPassword } from '../utils/password.js';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
// demo wallet for new accounts; the real VELOOP wallet replaces this
const WELCOME_BALANCES = { VE: 500, SVE: 500, TOKEN: 2000 };

const sign = (user) => jwt.sign({ sub: user.id }, process.env.JWT_SECRET, { expiresIn: '2h' });
const text = (value) => (typeof value === 'string' ? value.trim() : '');

// POST /api/auth/register   role and balances are always set here, never taken from the request
export async function register(req, res) {
  const name = text(req.body?.name);
  const email = text(req.body?.email).toLowerCase();
  const phone = text(req.body?.phone);
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  const invalid = [];
  if (!/^.{2,80}$/.test(name)) invalid.push('name');
  if (email.length > 120 || !EMAIL.test(email)) invalid.push('email');
  if (!/^[6-9]\d{9}$/.test(phone)) invalid.push('phone');
  if (password.length < 8 || password.length > 200 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) invalid.push('password');
  if (req.body?.acceptTerms !== true) invalid.push('acceptTerms');
  if (invalid.length) throw new ApiError(422, 'VALIDATION_ERROR', { fields: invalid });

  if (await User.exists({ email })) throw new ApiError(409, 'EMAIL_TAKEN');

  const passwordHash = hashPassword(password);
  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      const userId = `VE${40000 + randomInt(50000)}`;
      const user = await User.create({ userId, name, email, phone, passwordHash, balances: WELCOME_BALANCES });
      return res.status(201).json({ token: sign(user) });
    } catch (err) {
      if (err.code !== 11000) throw err;
      if (err.keyPattern?.email) throw new ApiError(409, 'EMAIL_TAKEN');
    }
  }
  throw new ApiError(503, 'SERVER_ERROR');
}

// Stand-in until the real VELOOP auth is available.
export async function login(req, res) {
  const { userId, password } = req.body || {};
  const id = text(userId);
  const byEmail = id.length <= 120 && EMAIL.test(id);
  if (!(byEmail || /^VE\d{5}$/i.test(id)) || typeof password !== 'string' || !password || password.length > 200) {
    throw new ApiError(400, 'VALIDATION_ERROR');
  }

  // same error for a wrong ID and a wrong password, so member IDs can't be guessed
  const user = await User.findOne(byEmail ? { email: id.toLowerCase() } : { userId: id.toUpperCase() }).select('+passwordHash');
  if (!user || !checkPassword(password, user.passwordHash)) throw new ApiError(401, 'INVALID_CREDENTIALS');
  if (user.blocked) throw new ApiError(403, 'ACCOUNT_BLOCKED');

  res.json({ token: sign(user) });
}

// demo accounts whose password is published: one visitor must not lock the others out
const SHARED_DEMO = ['VE10025', 'VE20001'];

// POST /api/me/password   body: { current, next }
export async function changePassword(req, res) {
  const { current, next } = req.body || {};
  if (SHARED_DEMO.includes(req.user.userId)) throw new ApiError(403, 'DEMO_ACCOUNT');
  if (typeof next !== 'string' || next.length < 8 || next.length > 200 || !/[A-Za-z]/.test(next) || !/\d/.test(next)) {
    throw new ApiError(422, 'WEAK_PASSWORD');
  }
  const user = await User.findById(req.user._id).select('+passwordHash');
  if (typeof current !== 'string' || current.length > 200 || !checkPassword(current, user.passwordHash)) {
    throw new ApiError(400, 'WRONG_PASSWORD'); // not 401, which would sign the person out
  }
  user.passwordHash = hashPassword(next);
  user.passwordChangedAt = new Date();
  await user.save();
  res.json({ token: sign(user) });
}
