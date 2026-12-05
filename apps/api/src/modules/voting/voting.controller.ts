import type { NextFunction, Request, Response } from 'express';
import type { AuthenticatedRequest } from '../auth/auth.controller.js';
import type { VotingService } from './voting.service.js';
import type {
  CastBallotInput,
  IssueCredentialInput,
} from './voting.validation.js';

export class VotingController {
  constructor(private readonly votingService: VotingService) {}

  issueCredential = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const result = await this.votingService.issueCredential(
        req.params.electionId,
        req.authUser!.id,
        req.body as IssueCredentialInput,
      );
      res.status(201).json({ data: result });
    } catch (err) {
      next(err);
    }
  };

  /**
   * Cast Gateway: Không đọc cookie, không đọc authUser, không ghi IP hay lựa chọn phiếu.
   */
  castBallot = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const receipt = await this.votingService.castBallot(
        req.body as CastBallotInput,
      );
      res.status(201).json({ data: receipt });
    } catch (err) {
      next(err);
    }
  };

  verifyReceipt = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const receipt = await this.votingService.verifyReceipt(
        req.params.ciphertextHash,
      );
      res.status(200).json({ data: receipt });
    } catch (err) {
      next(err);
    }
  };
}
