import type { NextFunction, Response } from 'express';
import type { AuthenticatedRequest } from '../auth/auth.controller.js';
import type { ElectionsService } from './elections.service.js';
import { decideWorkflowApproval, getReconciliation, listWorkflowApprovals, requestWorkflowApproval } from './electionWorkflow.js';
import type {
  CreateContestInput,
  CreateElectionInput,
  DecideApprovalInput,
  RequestApprovalInput,
  UpdateElectionConfigInput,
} from './elections.validation.js';

export class ElectionsController {
  constructor(private readonly electionsService: ElectionsService) {}

  list = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const data = await this.electionsService.listForUser(req.authUser!.id);
      res.status(200).json({ data });
    } catch (err) {
      next(err);
    }
  };

  getById = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const data = await this.electionsService.getById(req.params.electionId);
      res.status(200).json({ data });
    } catch (err) {
      next(err);
    }
  };

  create = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const created = await this.electionsService.createElection(
        req.authUser!.id,
        req.body as CreateElectionInput,
      );
      res.status(201).json({ data: created });
    } catch (err) {
      next(err);
    }
  };

  updateConfig = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const updated = await this.electionsService.updateConfig(
        req.params.electionId,
        req.body as UpdateElectionConfigInput,
      );
      res.status(200).json({ data: updated });
    } catch (err) {
      next(err);
    }
  };

  addContest = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const created = await this.electionsService.addContest(
        req.params.electionId,
        req.body as CreateContestInput,
      );
      res.status(201).json({ data: created });
    } catch (err) {
      next(err);
    }
  };

  requestApproval = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const created = await requestWorkflowApproval(
        req.params.electionId,
        req.authUser!.id,
        req.body as RequestApprovalInput,
      );
      res.status(201).json({ data: created });
    } catch (err) {
      next(err);
    }
  };

  decideApproval = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const decided = await decideWorkflowApproval(
        req.params.electionId,
        req.params.approvalId,
        req.authUser!.id,
        req.body as DecideApprovalInput,
      );
      res.status(200).json({ data: decided });
    } catch (err) {
      next(err);
    }
  };

  listApprovals = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      res.json({ data: await listWorkflowApprovals(req.params.electionId) });
    } catch (error) { next(error); }
  };

  reconciliation = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      res.json({ data: await getReconciliation(req.params.electionId) });
    } catch (error) { next(error); }
  };

  open = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const updated = await this.electionsService.openElection(
        req.params.electionId,
        req.authUser!.id,
      );
      res.status(200).json({ data: updated });
    } catch (err) {
      next(err);
    }
  };

  close = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const updated = await this.electionsService.closeElection(
        req.params.electionId,
        req.authUser!.id,
      );
      res.status(200).json({ data: updated });
    } catch (err) {
      next(err);
    }
  };
}
