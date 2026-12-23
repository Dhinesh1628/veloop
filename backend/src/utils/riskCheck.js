import AuditLog from '../models/AuditLog.js';
import FraudEvent from '../models/FraudEvent.js';
import User from '../models/User.js';

const WINDOW_MS = 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

// Account age and history raise the score, but never enough to block on their own.
async function accountRisk(userId) {
  const [user, pastBlock] = await Promise.all([
    User.findById(userId).select('createdAt'),
    FraudEvent.exists({ user: userId, action: 'BLOCKED', createdAt: { $gte: new Date(Date.now() - 30 * DAY_MS) } }),
  ]);
  const isNew = user?.createdAt && Date.now() - user.createdAt.getTime() < DAY_MS;
  return (isNew ? 15 : 0) + (pastBlock ? 25 : 0);
}

// Checks recent join attempts from the same device or IP to flag rapid multi-account bursts.
export async function evaluateJoinRisk({ userId, giveawayId, ip, deviceId }) {
  const since = new Date(Date.now() - WINDOW_MS);
  const filters = [];
  if (deviceId) filters.push({ deviceId });
  if (ip) filters.push({ ip });

  if (filters.length === 0) {
    return { riskScore: 0, riskLevel: 'LOW', blocked: false };
  }

  const recentLogs = await AuditLog.find({
    giveaway: giveawayId,
    action: 'JOIN_GIVEAWAY',
    createdAt: { $gte: since },
    $or: filters,
  }).select('user deviceId ip');

  const deviceUsers = new Set([String(userId)]);
  const ipUsers = new Set([String(userId)]);
  let ipLogCount = 0;

  for (const log of recentLogs) {
    if (deviceId && log.deviceId === deviceId) {
      deviceUsers.add(String(log.user));
    }
    if (ip && log.ip === ip) {
      ipUsers.add(String(log.user));
      ipLogCount += 1;
    }
  }

  let riskScore = 10;
  if (deviceId && deviceUsers.size >= 3) {
    riskScore += 75;
  } else if (deviceId && deviceUsers.size === 2) {
    riskScore += 45;
  }

  // Only escalate IP-only bursts when no distinct devices are separating users, or when the IP burst is extreme
  if (!deviceId) {
    if (ipUsers.size >= 5 && ipLogCount >= 8) riskScore += 75;
    else if (ipUsers.size >= 3) riskScore += 35;
  } else if (ipUsers.size >= 8 && ipLogCount >= 15) {
    riskScore += 75;
  } else if (ipUsers.size >= 3) {
    riskScore += 15;
  }

  riskScore = Math.min(100, riskScore + (await accountRisk(userId)));
  const riskLevel = riskScore >= 80 ? 'CRITICAL' : riskScore >= 60 ? 'HIGH' : riskScore >= 30 ? 'MEDIUM' : 'LOW';
  return { riskScore, riskLevel, blocked: riskScore >= 80 };
}
