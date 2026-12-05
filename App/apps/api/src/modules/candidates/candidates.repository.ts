import type { Prisma } from '@prisma/client';
import { ConflictError } from '../../core/errors.js';
import { prisma } from '../../core/db.js';
import type { ElectionState } from '../elections/elections.repository.js';

export interface CandidateRecord {
  id: string;
  contestId: string;
  studentId: string | null;
  fullName: string;
  unitName: string | null;
  bioSummary: string | null;
  displayOrder: number;
  isActive: boolean;
}

export interface CandidatesRepository {
  getElectionState(electionId: string): Promise<ElectionState | null>;
  contestBelongsToElection(
    contestId: string,
    electionId: string,
  ): Promise<boolean>;
  findStudentUserId(studentId: string): Promise<string | null>;
  hasOperationalRoleInElection(
    userId: string,
    electionId: string,
  ): Promise<boolean>;
  listByElection(electionId: string): Promise<CandidateRecord[]>;
  findById(candidateId: string): Promise<CandidateRecord | null>;
  findDuplicateInContest(
    contestId: string,
    studentId: string,
  ): Promise<CandidateRecord | null>;
  create(data: {
    contestId: string;
    studentId?: string;
    fullName: string;
    unitName?: string;
    bioSummary?: string;
    displayOrder: number;
  }): Promise<CandidateRecord>;
  update(
    candidateId: string,
    data: {
      fullName?: string;
      unitName?: string;
      bioSummary?: string;
      displayOrder?: number;
    },
  ): Promise<CandidateRecord>;
  delete(candidateId: string): Promise<void>;
}

async function lockDraft(tx: Prisma.TransactionClient, contestId: string) {
  const rows = await tx.$queryRaw<{ id: string }[]>`
    SELECT elections.id FROM core.elections AS elections
    JOIN core.contests AS contests ON contests.election_id = elections.id
    WHERE contests.id = ${contestId}::uuid AND elections.state = 'DRAFT'
    FOR UPDATE OF elections
  `;
  if (!rows.length) throw new ConflictError('Cuộc bầu cử đã khóa cấu hình.');
}

export class PrismaCandidatesRepository implements CandidatesRepository {
  async getElectionState(electionId: string): Promise<ElectionState | null> {
    const el = await prisma.election.findUnique({
      where: { id: electionId },
      select: { state: true },
    });
    return el?.state ?? null;
  }

  async contestBelongsToElection(
    contestId: string,
    electionId: string,
  ): Promise<boolean> {
    const c = await prisma.contest.findFirst({
      where: { id: contestId, electionId },
      select: { id: true },
    });
    return Boolean(c);
  }

  async findStudentUserId(studentId: string): Promise<string | null> {
    const stu = await prisma.student.findUnique({
      where: { id: studentId },
      select: { userId: true },
    });
    return stu?.userId ?? null;
  }

  async hasOperationalRoleInElection(
    userId: string,
    electionId: string,
  ): Promise<boolean> {
    const assignment = await prisma.userRole.findFirst({
      where: {
        userId,
        electionId,
        revokedAt: null,
        role: { code: { in: ['COMMITTEE', 'SUPERVISOR'] } },
      },
      select: { id: true },
    });
    return Boolean(assignment);
  }

  async listByElection(electionId: string): Promise<CandidateRecord[]> {
    return prisma.candidate.findMany({
      where: { contest: { electionId }, isActive: true },
      orderBy: [{ displayOrder: 'asc' }, { fullName: 'asc' }],
    });
  }

  async findById(candidateId: string): Promise<CandidateRecord | null> {
    return prisma.candidate.findUnique({ where: { id: candidateId } });
  }

  async findDuplicateInContest(
    contestId: string,
    studentId: string,
  ): Promise<CandidateRecord | null> {
    return prisma.candidate.findFirst({
      where: { contestId, studentId },
    });
  }

  async create(data: {
    contestId: string;
    studentId?: string;
    fullName: string;
    unitName?: string;
    bioSummary?: string;
    displayOrder: number;
  }): Promise<CandidateRecord> {
    return prisma.$transaction(async (tx) => {
      await lockDraft(tx, data.contestId);
      return tx.candidate.create({ data });
    });
  }

  async update(
    candidateId: string,
    data: {
      fullName?: string;
      unitName?: string;
      bioSummary?: string;
      displayOrder?: number;
    },
  ): Promise<CandidateRecord> {
    return prisma.$transaction(async (tx) => {
      const candidate = await tx.candidate.findUniqueOrThrow({ where: { id: candidateId } });
      await lockDraft(tx, candidate.contestId);
      return tx.candidate.update({ where: { id: candidateId }, data });
    });
  }

  async delete(candidateId: string): Promise<void> {
    await prisma.$transaction(async (tx) => {
      const candidate = await tx.candidate.findUniqueOrThrow({ where: { id: candidateId } });
      await lockDraft(tx, candidate.contestId);
      await tx.candidate.delete({ where: { id: candidateId } });
    });
  }
}
