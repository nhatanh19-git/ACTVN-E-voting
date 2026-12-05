import type { NextFunction, Response } from 'express';
import type { AuthenticatedRequest } from '../auth/auth.controller.js';
import type { ResultsService } from './results.service.js';
import type {
  PublishResultInput,
  RecordPreliminaryResultInput,
} from './results.validation.js';

export class ResultsController {
  constructor(private readonly resultsService: ResultsService) {}

  recordPreliminary = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const created = await this.resultsService.recordPreliminary(
        req.params.electionId,
        req.body as RecordPreliminaryResultInput,
      );
      res.status(201).json({ data: created });
    } catch (err) {
      next(err);
    }
  };

  getPreliminary = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const data = await this.resultsService.getPreliminary(
        req.params.electionId,
      );
      res.status(200).json({ data });
    } catch (err) {
      next(err);
    }
  };

  getPublished = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const data = await this.resultsService.getPublished(
        req.params.electionId,
      );
      res.status(200).json({ data });
    } catch (err) {
      next(err);
    }
  };

  publish = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const { electionResultId } = req.body as PublishResultInput;
      const published = await this.resultsService.publishResult(
        req.params.electionId,
        electionResultId,
      );
      res.status(200).json({ data: published });
    } catch (err) {
      next(err);
    }
  };
}
