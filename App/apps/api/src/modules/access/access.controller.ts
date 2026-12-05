import type { NextFunction, Response } from 'express';
import type { AuthenticatedRequest } from '../auth/auth.controller.js';
import type { AccessService } from './access.service.js';
import type { AssignRoleInput } from './access.validation.js';

export class AccessController {
  constructor(private readonly accessService: AccessService) {}

  listByElection = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const assignments = await this.accessService.listByElection(
        req.params.electionId,
      );
      res.status(200).json({ data: assignments });
    } catch (err) {
      next(err);
    }
  };

  assignRole = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const created = await this.accessService.assignRole(
        req.authUser!.id,
        req.body as AssignRoleInput,
      );
      res.status(201).json({ data: created });
    } catch (err) {
      next(err);
    }
  };

  revokeRole = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      await this.accessService.revokeRole(req.params.assignmentId);
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  };
}
