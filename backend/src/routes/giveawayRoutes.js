import { Router } from 'express';
import { getCurrent, getPrevious, getWinners, getMe, getMyHistory, getGiveaway, getMyStatus, getMyClaim, listPublic, updateMe } from '../controllers/giveawayController.js';
import { joinGiveaway } from '../controllers/joinController.js';
import { submitClaim } from '../controllers/claimController.js';
import { login, register, changePassword } from '../controllers/authController.js';
import {
  getAdminOverview,
  updateClaimStatus,
  endGiveawayNow,
  triggerSelectWinners,
  listMembers,
  exportClaims,
  setMemberBlocked,
  scheduleGiveaway,
} from '../controllers/adminController.js';
import * as portal from '../controllers/portalController.js';
import { getDraw } from '../controllers/drawController.js';
import { requireAuth, optionalAuth, requireAdmin, requireMember, requireNotBlocked } from '../middleware/auth.js';
import { registerLimiter, loginLimiter, actionLimiter, readLimiter, adminLimiter } from '../middleware/rateLimit.js';

const router = Router();

router.post('/auth/register', registerLimiter, register);
router.post('/auth/login', loginLimiter, login);
router.get('/me', requireAuth, requireNotBlocked, readLimiter, getMe);
router.post('/me/password', requireAuth, requireNotBlocked, loginLimiter, changePassword);
router.patch('/me', requireAuth, requireNotBlocked, actionLimiter, updateMe);
router.get('/me/history', requireAuth, requireNotBlocked, readLimiter, getMyHistory);

router.get('/giveaways', readLimiter, listPublic);
router.get('/giveaways/:id/draw', readLimiter, getDraw);
router.get('/giveaways/current', readLimiter, getCurrent);
router.get('/giveaways/previous', readLimiter, getPrevious);
router.get('/giveaways/previous/winners', readLimiter, getPrevious);
router.get('/giveaways/:id', readLimiter, getGiveaway);
router.get('/giveaways/:id/winners', optionalAuth, readLimiter, getWinners);
router.get('/giveaways/:id/my-status', requireAuth, requireNotBlocked, readLimiter, getMyStatus);
router.get('/giveaways/:id/my-claim', requireAuth, requireNotBlocked, readLimiter, getMyClaim);
router.post('/giveaways/:id/join', requireAuth, requireNotBlocked, requireMember, actionLimiter, joinGiveaway);
router.post('/giveaways/:id/claim', requireAuth, requireNotBlocked, requireMember, actionLimiter, submitClaim);

router.get('/admin/overview', requireAuth, requireAdmin, adminLimiter, getAdminOverview);
router.patch('/admin/claims/:claimId/status', requireAuth, requireAdmin, adminLimiter, updateClaimStatus);
router.post('/admin/giveaways', requireAuth, requireAdmin, adminLimiter, scheduleGiveaway);
router.post('/admin/giveaways/:id/end', requireAuth, requireAdmin, adminLimiter, endGiveawayNow);
router.post('/admin/giveaways/:id/select-winners', requireAuth, requireAdmin, adminLimiter, triggerSelectWinners);
router.get('/admin/claims/export', requireAuth, requireAdmin, adminLimiter, exportClaims);
router.get('/admin/members', requireAuth, requireAdmin, adminLimiter, listMembers);
router.patch('/admin/members/:userId/block', requireAuth, requireAdmin, adminLimiter, setMemberBlocked);

const admin = [requireAuth, requireAdmin, adminLimiter];
router.get('/admin/stats', admin, portal.getStats);
router.get('/admin/giveaways', admin, portal.listGiveaways);
router.patch('/admin/giveaways/:id', admin, portal.editGiveaway);
router.post('/admin/giveaways/:id/publish', admin, portal.publishGiveaway);
router.post('/admin/giveaways/:id/publish-winners', admin, portal.publishWinners);
router.post('/admin/giveaways/:id/verify-winners', admin, portal.verifyAllWinners);
router.get('/admin/participants', admin, portal.listParticipants);
router.get('/admin/participants/:userId', admin, portal.getParticipant);
router.get('/admin/entries', admin, portal.listEntries);
router.get('/admin/transactions', admin, portal.listTransactions);
router.get('/admin/winners', admin, portal.listWinners);
router.post('/admin/winners/:winnerId/verify', admin, portal.verifyWinner);
router.post('/admin/winners/:winnerId/disqualify', admin, portal.disqualifyWinner);
router.get('/admin/claims', admin, portal.listClaims);
router.get('/admin/claims/:claimId', admin, portal.getClaim);
router.post('/admin/claims/:claimId/notes', admin, portal.addClaimNote);
router.get('/admin/fraud', admin, portal.listFraud);
router.patch('/admin/fraud/:eventId', admin, portal.reviewFraud);
router.get('/admin/audit', admin, portal.listAudit);
router.get('/admin/settings', admin, portal.getSettings);
router.patch('/admin/settings', admin, portal.updateSettings);

export default router;
