import AuditLog from '../models/AuditLog.js';

const WINDOW_MS = 60 * 1000;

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

  riskScore = Math.min(100, riskScore);
  const riskLevel = riskScore >= 80 ? 'CRITICAL' : riskScore >= 60 ? 'HIGH' : riskScore >= 30 ? 'MEDIUM' : 'LOW';
  return { riskScore, riskLevel, blocked: riskScore >= 80 };
}
