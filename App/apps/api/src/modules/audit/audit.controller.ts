import type { NextFunction, Response } from 'express';
import type { AuthenticatedRequest } from '../auth/auth.controller.js';
import type { AuditService } from './audit.service.js';
import { listAuditLogsQuerySchema } from './audit.validation.js';

export class AuditController {
  constructor(private readonly auditService: AuditService) {}

  list = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const query = listAuditLogsQuerySchema.parse({
        ...req.query,
        ...(req.params.electionId ? { electionId: req.params.electionId } : {}),
      });
      const rows = await this.auditService.listLogs(query);
      res.status(200).json({
        data: rows.map((r) => ({ ...r, seq: r.seq.toString() })),
      });
    } catch (err) {
      next(err);
    }
  };

  verify = async (
    _req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const result = await this.auditService.verifyIntegrity();
      res.status(200).json({ data: result });
    } catch (err) {
      next(err);
    }
  };
}
