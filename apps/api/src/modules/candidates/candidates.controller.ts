import type { NextFunction, Response } from 'express';
import { prisma } from '../../core/db.js';
import { NotFoundError } from '../../core/errors.js';
import type { AuthenticatedRequest } from '../auth/auth.controller.js';
import type { CandidatesService } from './candidates.service.js';
import type {
  CreateCandidateInput,
  UpdateCandidateInput,
} from './candidates.validation.js';

export class CandidatesController {
  constructor(private readonly candidatesService: CandidatesService) {}

  list = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const data = await this.candidatesService.listByElection(
        req.params.electionId,
      );
      if (req.authUser?.role !== 'COMMITTEE' && req.authUser?.role !== 'SUPERVISOR') {
        res.status(200).json({ data: data.map(({ studentId: _studentId, ...candidate }) => candidate) });
        return;
      }
      const students = await prisma.student.findMany({
        where: { id: { in: data.flatMap((item) => item.studentId ? [item.studentId] : []) } },
        select: { id: true, studentCode: true },
      });
      const codes = new Map(students.map((item) => [item.id, item.studentCode]));
      res.status(200).json({ data: data.map((item) => ({
        ...item, studentCode: item.studentId ? codes.get(item.studentId) : undefined,
      })) });
    } catch (err) {
      next(err);
    }
  };

  add = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const { studentCode, ...input } = req.body as CreateCandidateInput;
      if (studentCode) {
        const student = await prisma.student.findUnique({
          where: { studentCode: studentCode.toUpperCase(), status: 'ACTIVE' },
          select: { id: true },
        });
        if (!student) throw new NotFoundError('Không tìm thấy mã sinh viên của ứng viên.');
        input.studentId = student.id;
      }
      const created = await this.candidatesService.addCandidate(
        req.params.electionId,
        input,
      );
      res.status(201).json({ data: created });
    } catch (err) {
      next(err);
    }
  };

  update = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const updated = await this.candidatesService.updateCandidate(
        req.params.electionId,
        req.params.candidateId,
        req.body as UpdateCandidateInput,
      );
      res.status(200).json({ data: updated });
    } catch (err) {
      next(err);
    }
  };

  remove = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      await this.candidatesService.removeCandidate(
        req.params.electionId,
        req.params.candidateId,
      );
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  };
}
