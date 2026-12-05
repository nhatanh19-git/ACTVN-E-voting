import { prisma } from '../../core/db.js';
import type { ElectionState } from '../elections/elections.repository.js';

export interface CandidateResultRecord {
  id: string;
  contestId: string;
  candidateId: string | null;
  selectionKind: 'CANDIDATE' | 'UNDERVOTE' | 'OVERVOTE' | 'WRITEIN';
  voteCount: number;
  outcome: string;
}

export interface ElectionResultRecord {
  id: string;
  electionId: string;
  tallyRunId: string;
  totalCredentialsIssued: number;
  totalBallotsCast: number;
  merkleRoot: string;
  resultHash: string;
  tallyWorkerImageHash: string;
  status: 'PRELIMINARY' | 'PUBLISHED' | 'SUPERSEDED';
  computedAt: Date;
  publishedAt: Date | null;
  candidateResults: CandidateResultRecord[];
}

export interface ResultsRepository {
  getElectionState(electionId: string): Promise<ElectionState | null>;
  savePreliminaryResult(data: {
    electionId: string;
    tallyRunId: string;
    totalCredentialsIssued: number;
    totalBallotsCast: number;
    merkleRoot: string;
    resultHash: string;
    tallyWorkerImageHash: string;
    candidateResults: Omit<CandidateResultRecord, 'id'>[];
  }): Promise<ElectionResultRecord>;
  findPreliminaryByElection(
    electionId: string,
  ): Promise<ElectionResultRecord | null>;
  findPublishedByElection(
    electionId: string,
  ): Promise<ElectionResultRecord | null>;
  findById(resultId: string): Promise<ElectionResultRecord | null>;
  publishResultTx(
    electionId: string,
    resultId: string,
  ): Promise<ElectionResultRecord>;
}

export class PrismaResultsRepository implements ResultsRepository {
  async getElectionState(electionId: string): Promise<ElectionState | null> {
    const el = await prisma.election.findUnique({
      where: { id: electionId },
      select: { state: true },
    });
    return el?.state ?? null;
  }

  async savePreliminaryResult(data: {
    electionId: string;
    tallyRunId: string;
    totalCredentialsIssued: number;
    totalBallotsCast: number;
    merkleRoot: string;
    resultHash: string;
    tallyWorkerImageHash: string;
    candidateResults: Omit<CandidateResultRecord, 'id'>[];
  }): Promise<ElectionResultRecord> {
    return prisma.electionResult.create({
      data: {
        electionId: data.electionId,
        tallyRunId: data.tallyRunId,
        totalCredentialsIssued: data.totalCredentialsIssued,
        totalBallotsCast: data.totalBallotsCast,
        merkleRoot: data.merkleRoot,
        resultHash: data.resultHash,
        tallyWorkerImageHash: data.tallyWorkerImageHash,
        status: 'PRELIMINARY',
        candidateResults: {
          create: data.candidateResults,
        },
      },
      include: { candidateResults: { include: { candidate: { select: { fullName: true, unitName: true } } } } },
    });
  }

  async findPreliminaryByElection(
    electionId: string,
  ): Promise<ElectionResultRecord | null> {
    return prisma.electionResult.findFirst({
      where: { electionId, status: 'PRELIMINARY' },
      include: { candidateResults: { include: { candidate: { select: { fullName: true, unitName: true } } } } },
      orderBy: { computedAt: 'desc' },
    });
  }

  async findPublishedByElection(
    electionId: string,
  ): Promise<ElectionResultRecord | null> {
    return prisma.electionResult.findFirst({
      where: { electionId, status: 'PUBLISHED' },
      include: { candidateResults: { include: { candidate: { select: { fullName: true, unitName: true } } } } },
      orderBy: { publishedAt: 'desc' },
    });
  }

  async findById(resultId: string): Promise<ElectionResultRecord | null> {
    return prisma.electionResult.findUnique({
      where: { id: resultId },
      include: { candidateResults: { include: { candidate: { select: { fullName: true, unitName: true } } } } },
    });
  }

  async publishResultTx(
    electionId: string,
    resultId: string,
  ): Promise<ElectionResultRecord> {
    return prisma.$transaction(async (tx) => {
      const updated = await tx.electionResult.update({
        where: { id: resultId },
        data: { status: 'PUBLISHED', publishedAt: new Date() },
        include: { candidateResults: { include: { candidate: { select: { fullName: true, unitName: true } } } } },
      });

      await tx.election.update({
        where: { id: electionId },
        data: { state: 'PUBLISHED', version: { increment: 1 } },
      });

      return updated;
    });
  }
}
