import { Router } from 'express';
import { getCurrent, getPrevious, getWinners, getMe, getMyHistory, getGiveaway, getMyStatus, getMyClaim } from '../controllers/giveawayController.js';
import { joinGiveaway } from '../controllers/joinController.js';
import { submitClaim } from '../controllers/claimController.js';
import { login, register } from '../controllers/authController.js';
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
import { requireAuth, optionalAuth, requireAdmin, requireNotBlocked } from '../middleware/auth.js';
import { registerLimiter, loginLimiter, actionLimiter, readLimiter, adminLimiter } from '../middleware/rateLimit.js';

const router = Router();

router.post('/auth/register', registerLimiter, register);
router.post('/auth/login', loginLimiter, login);
router.get('/me', requireAuth, requireNotBlocked, readLimiter, getMe);
router.get('/me/history', requireAuth, requireNotBlocked, readLimiter, getMyHistory);

router.get('/giveaways/current', readLimiter, getCurrent);
router.get('/giveaways/previous', readLimiter, getPrevious);
router.get('/giveaways/previous/winners', readLimiter, getPrevious);
router.get('/giveaways/:id', readLimiter, getGiveaway);
router.get('/giveaways/:id/winners', optionalAuth, readLimiter, getWinners);
router.get('/giveaways/:id/my-status', requireAuth, requireNotBlocked, readLimiter, getMyStatus);
router.get('/giveaways/:id/my-claim', requireAuth, requireNotBlocked, readLimiter, getMyClaim);
router.post('/giveaways/:id/join', requireAuth, requireNotBlocked, actionLimiter, joinGiveaway);
router.post('/giveaways/:id/claim', requireAuth, requireNotBlocked, actionLimiter, submitClaim);

router.get('/admin/overview', requireAuth, requireAdmin, adminLimiter, getAdminOverview);
router.patch('/admin/claims/:claimId/status', requireAuth, requireAdmin, adminLimiter, updateClaimStatus);
router.post('/admin/giveaways', requireAuth, requireAdmin, adminLimiter, scheduleGiveaway);
router.post('/admin/giveaways/:id/end', requireAuth, requireAdmin, adminLimiter, endGiveawayNow);
router.post('/admin/giveaways/:id/select-winners', requireAuth, requireAdmin, adminLimiter, triggerSelectWinners);
router.get('/admin/claims/export', requireAuth, requireAdmin, adminLimiter, exportClaims);
router.get('/admin/members', requireAuth, requireAdmin, adminLimiter, listMembers);
router.patch('/admin/members/:userId/block', requireAuth, requireAdmin, adminLimiter, setMemberBlocked);

export default router;
