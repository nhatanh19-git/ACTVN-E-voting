import type { NextFunction, Response } from 'express';
import type { AuthenticatedRequest } from '../auth/auth.controller.js';
import type { VoterRollService } from './voterRoll.service.js';
import {
  listVotersQuerySchema,
  type ImportVotersInput,
} from './voterRoll.validation.js';

export class VoterRollController {
  constructor(private readonly voterRollService: VoterRollService) {}

  importVoters = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const report = await this.voterRollService.importVoters(
        req.params.electionId,
        req.body as ImportVotersInput,
      );
      res.status(200).json({ data: report });
    } catch (err) {
      next(err);
    }
  };

  list = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const query = listVotersQuerySchema.parse(req.query);
      const data = await this.voterRollService.listVoters(
        req.params.electionId,
        query,
      );
      res.status(200).json({ data });
    } catch (err) {
      next(err);
    }
  };

  summary = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const data = await this.voterRollService.getUnitSummary(
        req.params.electionId,
      );
      res.status(200).json({ data });
    } catch (err) {
      next(err);
    }
  };

  checkMe = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const data = await this.voterRollService.checkMyEligibility(
        req.params.electionId,
        req.authUser!.id,
      );
      res.status(200).json({ data });
    } catch (err) {
      next(err);
    }
  };
}
