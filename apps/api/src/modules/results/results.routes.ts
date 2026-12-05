import { Router } from 'express';
import { requireRole } from '../access/access.routes.js';
import { requireAuth } from '../auth/auth.routes.js';
import { ResultsController } from './results.controller.js';
import { PrismaResultsRepository } from './results.repository.js';
import { ResultsService } from './results.service.js';

const resultsRepository = new PrismaResultsRepository();
export const resultsService = new ResultsService(resultsRepository);
const resultsController = new ResultsController(resultsService);

export const resultsRouter = Router({ mergeParams: true });

resultsRouter.use(requireAuth);

resultsRouter.get(
  '/',
  requireRole(['VOTER', 'COMMITTEE', 'SUPERVISOR'], 'electionId'),
  resultsController.getPublished,
);

resultsRouter.get(
  '/preliminary',
  requireRole(['COMMITTEE', 'SUPERVISOR'], 'electionId'),
  resultsController.getPreliminary,
);

