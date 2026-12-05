import { Router } from 'express';
import { csrfProtection } from '../../core/csrf.js';
import { validateBody } from '../../core/validate.js';
import { requireRole } from '../access/access.routes.js';
import { requireAuth } from '../auth/auth.routes.js';
import { CandidatesController } from './candidates.controller.js';
import { PrismaCandidatesRepository } from './candidates.repository.js';
import { CandidatesService } from './candidates.service.js';
import {
  createCandidateSchema,
  updateCandidateSchema,
} from './candidates.validation.js';

const candidatesRepository = new PrismaCandidatesRepository();
export const candidatesService = new CandidatesService(candidatesRepository);
const candidatesController = new CandidatesController(candidatesService);

export const candidatesRouter = Router({ mergeParams: true });

candidatesRouter.use(requireAuth);

candidatesRouter.get(
  '/',
  requireRole(['VOTER', 'COMMITTEE', 'SUPERVISOR'], 'electionId'),
  candidatesController.list,
);

candidatesRouter.post(
  '/',
  csrfProtection,
  requireRole(['COMMITTEE'], 'electionId'),
  validateBody(createCandidateSchema),
  candidatesController.add,
);

candidatesRouter.patch(
  '/:candidateId',
  csrfProtection,
  requireRole(['COMMITTEE'], 'electionId'),
  validateBody(updateCandidateSchema),
  candidatesController.update,
);

candidatesRouter.delete(
  '/:candidateId',
  csrfProtection,
  requireRole(['COMMITTEE'], 'electionId'),
  candidatesController.remove,
);
