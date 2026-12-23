import AuditLog from '../models/AuditLog.js';

// Records who did an admin action. There is no API to change or delete these.
export function recordAdmin(req, action, extra = {}) {
  return AuditLog.create({ action, actor: req.user._id, user: req.user._id, ip: req.ip, ...extra });
}
