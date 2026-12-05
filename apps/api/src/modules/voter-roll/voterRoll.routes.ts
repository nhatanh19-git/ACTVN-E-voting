import { Router } from 'express';
import { csrfProtection } from '../../core/csrf.js';
import { validateBody } from '../../core/validate.js';
import { requireRole } from '../access/access.routes.js';
import { requireAuth } from '../auth/auth.routes.js';
import { VoterRollController } from './voterRoll.controller.js';
import { PrismaVoterRollRepository } from './voterRoll.repository.js';
import { VoterRollService } from './voterRoll.service.js';
import { importVotersSchema } from './voterRoll.validation.js';

const voterRollRepository = new PrismaVoterRollRepository();
export const voterRollService = new VoterRollService(voterRollRepository);
const voterRollController = new VoterRollController(voterRollService);

export const voterRollRouter = Router({ mergeParams: true });

voterRollRouter.use(requireAuth);

// Sinh viên tự kiểm tra tư cách của mình (chống IDOR)
voterRollRouter.get('/me', voterRollController.checkMe);

voterRollRouter.get(
  '/',
  requireRole(['COMMITTEE', 'SUPERVISOR'], 'electionId'),
  voterRollController.list,
);

voterRollRouter.get(
  '/summary',
  requireRole(['COMMITTEE', 'SUPERVISOR'], 'electionId'),
  voterRollController.summary,
);

voterRollRouter.post(
  '/imports',
  csrfProtection,
  requireRole(['COMMITTEE'], 'electionId'),
  validateBody(importVotersSchema),
  voterRollController.importVoters,
);
