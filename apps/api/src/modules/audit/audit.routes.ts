import { Router } from 'express';
import { csrfProtection } from '../../core/csrf.js';
import { requireRole } from '../access/access.routes.js';
import { requireAuth } from '../auth/auth.routes.js';
import { AuditController } from './audit.controller.js';
import { PrismaAuditRepository } from './audit.repository.js';
import { AuditService } from './audit.service.js';

const auditRepository = new PrismaAuditRepository();
export const auditService = new AuditService(auditRepository);
const auditController = new AuditController(auditService);

export const auditRouter = Router({ mergeParams: true });

auditRouter.use(requireAuth);

const requireScopedAuditor = requireRole(['COMMITTEE', 'SUPERVISOR', 'SYSTEM_ADMIN'], 'electionId');
const requireAdmin = requireRole(['SYSTEM_ADMIN']);
auditRouter.use((req, res, next) =>
  req.params.electionId ? requireScopedAuditor(req, res, next) : requireAdmin(req, res, next),
);

auditRouter.get(
  '/',
  auditController.list,
);

auditRouter.post(
  '/verify',
  csrfProtection,
  auditController.verify,
);
