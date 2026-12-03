import { Router } from 'express';
import {
  getMasterDashboard,
  getBranches,
  addBranch,
  updateBranch,
  deleteBranch,
  testBranchConnection,
  broadcastPricingToAllBranches,
  proxyToBranch,
  updateBranchDiscount,
} from '../controllers/masterAdminController';
import { authMiddleware } from '../middleware/auth';

const router = Router();

// Protect all master admin routes
router.use(authMiddleware);

// Consolidated Dashboard
router.get('/dashboard', getMasterDashboard);

// Branch Registry CRUD
router.get('/branches', getBranches);
router.post('/branches', addBranch);
router.put('/branches/:id', updateBranch);
router.delete('/branches/:id', deleteBranch);

// Live Connection Tester
router.post('/branches/test', testBranchConnection);

// Per-branch default order discount sync
router.post('/branches/:id/discount', updateBranchDiscount);

// Proxy API calls to a remote branch backend (used when viewing a remote branch in Admin Mode)
router.all('/branches/:branchId/proxy/*', proxyToBranch);

// Central Pricing & Promotional Discount Broadcast
router.post('/broadcast-pricing', broadcastPricingToAllBranches);

export default router;
