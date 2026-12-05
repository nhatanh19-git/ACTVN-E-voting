import { Router, type NextFunction, type Response } from 'express';
import { csrfProtection } from '../../core/csrf.js';
import { prisma } from '../../core/db.js';
import { ForbiddenError, UnauthorizedError } from '../../core/errors.js';
import { validateBody } from '../../core/validate.js';
import type { AuthenticatedRequest } from '../auth/auth.controller.js';
import { requireAuth } from '../auth/auth.routes.js';
import { AccessController } from './access.controller.js';
import { PrismaAccessRepository } from './access.repository.js';
import { AccessService } from './access.service.js';
import { assignRoleSchema, type RoleCode } from './access.validation.js';

const accessRepository = new PrismaAccessRepository();
export const accessService = new AccessService(accessRepository);
const accessController = new AccessController(accessService);

/**
 * Middleware phân quyền mặc định từ chối (Default-Deny RBAC).
 * Kiểm tra vai trò của user hiện tại trong phạm vi electionId (nếu có).
 */
export function requireRole(
  allowedRoles: RoleCode[],
  electionParamKey?: string,
) {
  return async (
    req: AuthenticatedRequest,
    _res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      if (!req.authUser) {
        throw new UnauthorizedError();
      }
      const electionId = electionParamKey
        ? req.params[electionParamKey]
        : undefined;

      const allowed = await accessService.hasAnyRole(
        req.authUser.id,
        allowedRoles,
        electionId,
      );

      const eligible = !allowed && electionId && allowedRoles.includes('VOTER')
        && await prisma.eligibleVoter.findFirst({
          where: { electionId, isEligible: true, student: { userId: req.authUser.id, status: 'ACTIVE' } },
          select: { id: true },
        });
      if (!allowed && !eligible) {
        throw new ForbiddenError();
      }
      next();
    } catch (err) {
      next(err);
    }
  };
}

export const accessRouter = Router();

accessRouter.get(
  '/elections/:electionId/roles',
  requireAuth,
  requireRole(['COMMITTEE', 'SUPERVISOR', 'SYSTEM_ADMIN'], 'electionId'),
  accessController.listByElection,
);

accessRouter.post(
  '/roles',
  csrfProtection,
  requireAuth,
  requireRole(['SYSTEM_ADMIN']),
  validateBody(assignRoleSchema),
  accessController.assignRole,
);

accessRouter.delete(
  '/roles/:assignmentId',
  csrfProtection,
  requireAuth,
  requireRole(['SYSTEM_ADMIN']),
  accessController.revokeRole,
);
