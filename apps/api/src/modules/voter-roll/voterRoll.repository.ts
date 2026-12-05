import { ConflictError } from '../../core/errors.js';
import { prisma } from '../../core/db.js';
import type { ElectionState } from '../elections/elections.repository.js';

export interface EligibleVoterRecord {
  id: string;
  electionId: string;
  studentId: string;
  studentCode: string;
  fullName: string;
  unitSnapshot: string;
  isEligible: boolean;
  credentialIssued: boolean;
}

export interface UnitSummaryRecord {
  unitSnapshot: string;
  eligibleCount: number;
  credentialsIssued: number;
}

export interface VoterRollRepository {
  getElectionState(electionId: string): Promise<ElectionState | null>;
  findStudentsByCodes(
    codes: string[],
  ): Promise<{ id: string; studentCode: string }[]>;
  findExistingStudentIdsInElection(electionId: string): Promise<Set<string>>;
  insertBatch(
    electionId: string,
    rows: { studentId: string; unitSnapshot: string }[],
  ): Promise<number>;
  listByElection(params: {
    electionId: string;
    cursor?: string;
    limit: number;
    unitSnapshot?: string;
    search?: string;
  }): Promise<EligibleVoterRecord[]>;
  getUnitSummary(electionId: string): Promise<UnitSummaryRecord[]>;
  checkEligibilityByUserId(
    electionId: string,
    userId: string,
  ): Promise<{ isEligible: boolean; credentialIssued: boolean } | null>;
}

export class PrismaVoterRollRepository implements VoterRollRepository {
  async getElectionState(electionId: string): Promise<ElectionState | null> {
    const el = await prisma.election.findUnique({
      where: { id: electionId },
      select: { state: true },
    });
    return el?.state ?? null;
  }

  async findStudentsByCodes(
    codes: string[],
  ): Promise<{ id: string; studentCode: string }[]> {
    return prisma.student.findMany({
      where: { studentCode: { in: codes }, status: 'ACTIVE' },
      select: { id: true, studentCode: true },
    });
  }

  async findExistingStudentIdsInElection(
    electionId: string,
  ): Promise<Set<string>> {
    const rows = await prisma.eligibleVoter.findMany({
      where: { electionId },
      select: { studentId: true },
    });
    return new Set(rows.map((r) => r.studentId));
  }

  async insertBatch(
    electionId: string,
    rows: { studentId: string; unitSnapshot: string }[],
  ): Promise<number> {
    return prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM core.elections WHERE id = ${electionId}::uuid AND state = 'DRAFT' FOR UPDATE`.then((rows) => {
        if (!(rows as unknown[]).length) throw new ConflictError('Cuộc bầu cử đã khóa cấu hình.');
      });
      const res = await tx.eligibleVoter.createMany({
      data: rows.map((r) => ({
        electionId,
        studentId: r.studentId,
        unitSnapshot: r.unitSnapshot,
        isEligible: true,
      })),
      skipDuplicates: true,
    });
      return res.count;
    });
  }

  async listByElection(params: {
    electionId: string;
    cursor?: string;
    limit: number;
    unitSnapshot?: string;
    search?: string;
  }): Promise<EligibleVoterRecord[]> {
    const rows = await prisma.eligibleVoter.findMany({
      where: {
        electionId: params.electionId,
        ...(params.search ? { OR: [
          { student: { studentCode: { contains: params.search, mode: 'insensitive' } } },
          { unitSnapshot: { contains: params.search, mode: 'insensitive' } },
        ] } : {}),
        ...(params.unitSnapshot ? { unitSnapshot: params.unitSnapshot } : {}),
      },
      take: params.limit,
      ...(params.cursor ? { skip: 1, cursor: { id: params.cursor } } : {}),
      include: {
        student: { select: { studentCode: true, fullName: true } },
        participation: { select: { id: true } },
      },
      orderBy: { addedAt: 'asc' },
    });

    return rows.map((r) => ({
      id: r.id,
      electionId: r.electionId,
      studentId: r.studentId,
      studentCode: r.student.studentCode,
      fullName: r.student.fullName,
      unitSnapshot: r.unitSnapshot,
      isEligible: r.isEligible,
      credentialIssued: Boolean(r.participation),
    }));
  }

  async getUnitSummary(electionId: string): Promise<UnitSummaryRecord[]> {
    const rows = await prisma.eligibleVoter.findMany({
      where: { electionId, isEligible: true },
      select: {
        unitSnapshot: true,
        participation: { select: { id: true } },
      },
    });

    const grouped = new Map<string, UnitSummaryRecord>();
    for (const r of rows) {
      const curr = grouped.get(r.unitSnapshot) ?? {
        unitSnapshot: r.unitSnapshot,
        eligibleCount: 0,
        credentialsIssued: 0,
      };
      curr.eligibleCount += 1;
      if (r.participation) curr.credentialsIssued += 1;
      grouped.set(r.unitSnapshot, curr);
    }
    return Array.from(grouped.values());
  }

  async checkEligibilityByUserId(
    electionId: string,
    userId: string,
  ): Promise<{ isEligible: boolean; credentialIssued: boolean } | null> {
    const student = await prisma.student.findUnique({
      where: { userId },
      select: { id: true },
    });
    if (!student) return null;

    const entry = await prisma.eligibleVoter.findUnique({
      where: {
        electionId_studentId: { electionId, studentId: student.id },
      },
      include: { participation: { select: { id: true } } },
    });
    if (!entry) return { isEligible: false, credentialIssued: false };
    return {
      isEligible: entry.isEligible,
      credentialIssued: Boolean(entry.participation),
    };
  }
}
