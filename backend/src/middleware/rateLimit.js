import { rateLimit, ipKeyGenerator } from 'express-rate-limit';
import { MongoStore } from './rateStore.js';

const handler = (req, res) => res.status(429).json({ code: 'RATE_LIMITED' });
const skipInTest = () => process.env.NODE_ENV === 'test';

// slows down bulk sign-ups from one address
export const registerLimiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 10, skip: skipInTest, handler, store: new MongoStore('register:') });

export const loginLimiter = rateLimit({ windowMs: 60 * 1000, limit: 10, skip: skipInTest, handler, store: new MongoStore('login:') });

// per user when logged in, otherwise per IP
export const actionLimiter = rateLimit({
  store: new MongoStore('action:'),
  windowMs: 60 * 1000,
  limit: 20,
  skip: skipInTest,
  keyGenerator: (req) => req.user?.id || ipKeyGenerator(req.ip),
  handler,
});

export const readLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 120,
  skip: skipInTest,
  keyGenerator: (req) => req.user?.id || ipKeyGenerator(req.ip),
  handler,
});

export const adminLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 240,
  skip: skipInTest,
  keyGenerator: (req) => req.user?.id || ipKeyGenerator(req.ip),
  handler,
});
