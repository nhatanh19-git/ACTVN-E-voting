import { Router } from 'express';
import { csrfProtection } from '../../core/csrf.js';
import { validateBody } from '../../core/validate.js';
import { requireRole } from '../access/access.routes.js';
import { requireAuth } from '../auth/auth.routes.js';
import { ElectionsController } from './elections.controller.js';
import { PrismaElectionsRepository } from './elections.repository.js';
import { ElectionsService } from './elections.service.js';
import {
  createContestSchema,
  createElectionSchema,
  decideApprovalSchema,
  requestApprovalSchema,
  updateElectionConfigSchema,
} from './elections.validation.js';

const electionsRepository = new PrismaElectionsRepository();
export const electionsService = new ElectionsService(electionsRepository);
const electionsController = new ElectionsController(electionsService);

export const electionsRouter = Router();

electionsRouter.use(requireAuth);

electionsRouter.get('/', electionsController.list);

electionsRouter.post(
  '/',
  csrfProtection,
  requireRole(['COMMITTEE']),
  validateBody(createElectionSchema),
  electionsController.create,
);

electionsRouter.get(
  '/:electionId',
  requireRole(['VOTER', 'COMMITTEE', 'SUPERVISOR'], 'electionId'),
  electionsController.getById,
);

electionsRouter.put(
  '/:electionId/config',
  csrfProtection,
  requireRole(['COMMITTEE'], 'electionId'),
  validateBody(updateElectionConfigSchema),
  electionsController.updateConfig,
);

electionsRouter.post(
  '/:electionId/contests',
  csrfProtection,
  requireRole(['COMMITTEE'], 'electionId'),
  validateBody(createContestSchema),
  electionsController.addContest,
);

electionsRouter.post(
  '/:electionId/approvals',
  csrfProtection,
  requireRole(['COMMITTEE'], 'electionId'),
  validateBody(requestApprovalSchema),
  electionsController.requestApproval,
);

electionsRouter.get(
  '/:electionId/approvals',
  requireRole(['COMMITTEE', 'SUPERVISOR'], 'electionId'),
  electionsController.listApprovals,
);

electionsRouter.get(
  '/:electionId/reconciliation',
  requireRole(['COMMITTEE', 'SUPERVISOR'], 'electionId'),
  electionsController.reconciliation,
);

electionsRouter.post(
  '/:electionId/approvals/:approvalId/decision',
  csrfProtection,
  requireRole(['SUPERVISOR'], 'electionId'),
  validateBody(decideApprovalSchema),
  electionsController.decideApproval,
);

electionsRouter.post(
  '/:electionId/open',
  csrfProtection,
  requireRole(['COMMITTEE'], 'electionId'),
  electionsController.open,
);

electionsRouter.post(
  '/:electionId/close',
  csrfProtection,
  requireRole(['COMMITTEE'], 'electionId'),
  electionsController.close,
);
