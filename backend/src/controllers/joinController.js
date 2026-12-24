import mongoose from 'mongoose';
import { createHmac } from 'node:crypto';
import FraudEvent from '../models/FraudEvent.js';
import Giveaway from '../models/Giveaway.js';
import User from '../models/User.js';
import Participation from '../models/Participation.js';
import EntryTransaction from '../models/EntryTransaction.js';
import AuditLog from '../models/AuditLog.js';
import Setting from '../models/Setting.js';
import { ensureSeed } from '../utils/draw.js';
import { ApiError } from '../utils/helpers.js';
import { evaluateJoinRisk } from '../utils/riskCheck.js';

function receipt(tx) {
  return {
    transactionId: tx.id,
    prizeId: tx.prizeId,
    currency: tx.currency,
    amount: tx.amount,
    balanceBefore: tx.balanceBefore,
    balanceAfter: tx.balanceAfter,
  };
}

// POST /api/giveaways/:id/join   body: { prizeId }   header: Idempotency-Key
// The client only says which prize. Fee, currency and user all come from the server.
export async function joinGiveaway(req, res) {
  if (await Setting.exists({ key: 'joinsPaused', value: true })) throw new ApiError(503, 'JOINS_PAUSED');
  const { prizeId } = req.body || {};
  const key = req.get('Idempotency-Key')?.trim() || undefined;
  const rawDevice = (req.get('X-Device-Id') || '').slice(0, 64);
  // only a keyed hash of the device identifier is ever stored
  const deviceId = rawDevice ? createHmac('sha256', process.env.JWT_SECRET).update(rawDevice).digest('hex') : '';
  if (typeof prizeId !== 'string' || !prizeId.trim() || (key && key.length > 100)) {
    throw new ApiError(400, 'VALIDATION_ERROR');
  }

  const giveaway = await Giveaway.findOne({ giveawayId: req.params.id, published: { $ne: false } });
  if (!giveaway) throw new ApiError(404, 'GIVEAWAY_NOT_FOUND');
  if (giveaway?.getStatus() === 'active') await ensureSeed(giveaway); // fingerprint exists before the first entry

  const log = (action, result, extra = {}) =>
    AuditLog.create({
      action,
      user: req.user._id,
      giveaway: giveaway._id,
      prizeId,
      result,
      ip: req.ip,
      deviceId: deviceId || undefined,
      requestId: key,
      ...extra,
    });

  const status = giveaway.getStatus();
  if (status === 'upcoming') throw new ApiError(400, 'GIVEAWAY_NOT_ACTIVE');
  if (status === 'ended') {
    await log('JOIN_REJECTED', 'GIVEAWAY_ENDED');
    throw new ApiError(400, 'GIVEAWAY_ENDED');
  }

  const prize = giveaway.prizes.find((p) => p.prizeId === prizeId);
  if (!prize) throw new ApiError(404, 'PRIZE_NOT_FOUND');

  // same request sent again (double click, retry) -> same answer, no second charge
  if (key) {
    const previous = await EntryTransaction.findOne({
      user: req.user._id,
      giveaway: giveaway._id,
      prizeId,
      idempotencyKey: key,
    });
    if (previous) return res.json(receipt(previous));
  }

  if (await Participation.exists({ user: req.user._id, giveaway: giveaway._id })) {
    await log('DUPLICATE_ATTEMPT', 'ALREADY_PARTICIPATING');
    throw new ApiError(409, 'ALREADY_PARTICIPATING');
  }

  const risk = await evaluateJoinRisk({
    userId: req.user._id,
    giveawayId: giveaway._id,
    ip: req.ip,
    deviceId,
  });
  if (risk.blocked || risk.riskLevel !== 'LOW') {
    await FraudEvent.create({
      user: req.user._id,
      giveaway: giveaway._id,
      prizeId,
      deviceHash: deviceId || undefined,
      riskScore: risk.riskScore,
      riskLevel: risk.riskLevel,
      reason: 'Several accounts joining from one device or network',
      signals: { hasDevice: Boolean(deviceId), ip: req.ip },
      action: risk.blocked ? 'BLOCKED' : 'FLAGGED',
    });
  }
  if (risk.blocked) {
    await log('JOIN_REJECTED', 'SUSPICIOUS_ACTIVITY', {
      riskScore: risk.riskScore,
      riskLevel: risk.riskLevel,
    });
    throw new ApiError(403, 'SUSPICIOUS_ACTIVITY', { riskLevel: risk.riskLevel });
  }

  const { currency, entryFee } = prize;
  const session = await mongoose.startSession();
  let tx;

  try {
    await session.withTransaction(async () => {
      // deduct only if the balance is high enough, in one atomic update
      const before = await User.findOneAndUpdate(
        { _id: req.user._id, [`balances.${currency}`]: { $gte: entryFee } },
        { $inc: { [`balances.${currency}`]: -entryFee } },
        { session },
      );
      if (!before) {
        const balance = (await User.findById(req.user._id).session(session)).balances[currency];
        throw new ApiError(402, `INSUFFICIENT_${currency}_BALANCE`, { currency, shortBy: entryFee - balance });
      }

      [tx] = await EntryTransaction.create(
        [
          {
            user: req.user._id,
            giveaway: giveaway._id,
            prizeId,
            currency,
            amount: entryFee,
            balanceBefore: before.balances[currency],
            balanceAfter: before.balances[currency] - entryFee,
            idempotencyKey: key,
          },
        ],
        { session },
      );

      // unique index: a second request at the same moment fails here and the whole transaction rolls back
      await Participation.create(
        [{ user: req.user._id, giveaway: giveaway._id, prizeId, entryCurrency: currency, entryAmount: entryFee, transaction: tx._id }],
        { session },
      );

      await Giveaway.updateOne(
        { _id: giveaway._id, 'prizes.prizeId': prizeId },
        { $inc: { 'prizes.$.participants': 1 } },
        { session },
      );
    });
  } catch (err) {
    if (err.code === 11000) {
      if (key) {
        const previous = await EntryTransaction.findOne({
          user: req.user._id,
          giveaway: giveaway._id,
          prizeId,
          idempotencyKey: key,
        });
        if (previous) return res.json(receipt(previous));
      }
      await log('DUPLICATE_ATTEMPT', 'ALREADY_PARTICIPATING');
      throw new ApiError(409, 'ALREADY_PARTICIPATING');
    }
    if (err instanceof ApiError) await log('JOIN_REJECTED', err.code);
    throw err;
  } finally {
    await session.endSession();
  }

  await log('ENTRY_FEE_DEDUCTED', 'SUCCESS', { amount: entryFee, currency });
  await log('JOIN_GIVEAWAY', 'SUCCESS', {
    amount: entryFee,
    currency,
    riskScore: risk.riskScore,
    riskLevel: risk.riskLevel,
  });
  res.status(201).json(receipt(tx));
}
