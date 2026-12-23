import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { ApiError } from '../utils/helpers.js';

async function readUser(req) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return null;
  try {
    const payload = jwt.verify(header.slice(7), process.env.JWT_SECRET, { algorithms: ['HS256'] });
    const user = await User.findById(payload.sub);
    // changing the password signs out every earlier session
    if (user?.passwordChangedAt && payload.iat < Math.floor(user.passwordChangedAt.getTime() / 1000)) return null;
    return user;
  } catch {
    return null;
  }
}

// The user always comes from the token, never from the request body
export async function requireAuth(req, res, next) {
  req.user = await readUser(req);
  if (!req.user) return next(new ApiError(401, 'LOGIN_REQUIRED'));
  next();
}

export async function optionalAuth(req, res, next) {
  req.user = await readUser(req);
  next();
}

export function requireNotBlocked(req, res, next) {
  if (req.user.blocked) return next(new ApiError(403, 'ACCOUNT_BLOCKED'));
  next();
}

// admins run the giveaway, so they can't take part in it
export function requireMember(req, res, next) {
  if (req.user.role === 'admin') return next(new ApiError(403, 'MEMBER_ONLY'));
  next();
}

export function requireAdmin(req, res, next) {
  if (req.user?.role !== 'admin') return next(new ApiError(403, 'ADMIN_REQUIRED'));
  next();
}
