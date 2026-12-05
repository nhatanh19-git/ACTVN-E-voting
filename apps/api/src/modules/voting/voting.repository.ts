import { Prisma } from '@prisma/client';
import { prisma } from '../../core/db.js';
import { ConflictError, ValidationError } from '../../core/errors.js';
import type { ElectionState } from '../elections/elections.repository.js';
import { sealBallot } from './ballotStorage.js';

export interface ElectionVotingInfo {
  id: string;
  state: ElectionState;
  openAt: Date;
  closeAt: Date;
  blindSignPublicKey: string | null;
}

export interface BallotReceiptRecord {
  electionId: string;
  ciphertextHash: string;
  receivedBucket: Date;
}

async function lockOpenElection(tx: Prisma.TransactionClient, electionId: string) {
  await tx.$queryRaw`SELECT id FROM core.elections WHERE id = ${electionId}::uuid FOR SHARE`;
  const election = await tx.election.findUnique({ where: { id: electionId } });
  const now = new Date();
  if (!election || election.state !== 'OPEN' || now < election.openAt || now >= election.closeAt) {
    throw new ConflictError('Cuộc bầu cử hiện không trong thời gian mở bỏ phiếu.');
  }
}

export interface VotingRepository {
  getElectionVotingInfo(electionId: string): Promise<ElectionVotingInfo | null>;
  issueCredentialTx(params: {
    electionId: string;
    userId: string;
    issuedBucket: Date;
    requestHash: string;
  }): Promise<{ eligibleVoterId: string }>;
  findReceiptByCiphertextHash(
    ciphertextHash: string,
  ): Promise<BallotReceiptRecord | null>;
  castBallotTx(params: {
    electionId: string;
    tokenHash: string;
    ciphertext: Buffer;
    ciphertextHash: string;
    bucket: Date;
  }): Promise<BallotReceiptRecord>;
}

export class PrismaVotingRepository implements VotingRepository {
  async getElectionVotingInfo(
    electionId: string,
  ): Promise<ElectionVotingInfo | null> {
    return prisma.election.findUnique({
      where: { id: electionId },
      select: {
        id: true,
        state: true,
        openAt: true,
        closeAt: true,
        blindSignPublicKey: true,
      },
    });
  }

  async issueCredentialTx(params: {
    electionId: string;
    userId: string;
    issuedBucket: Date;
    requestHash: string;
  }): Promise<{ eligibleVoterId: string }> {
    return prisma.$transaction(
      async (tx) => {
        await lockOpenElection(tx, params.electionId);
        const student = await tx.student.findUnique({
          where: { userId: params.userId, status: 'ACTIVE' },
          select: { id: true },
        });
        if (!student) {
          throw new ConflictError('Tài khoản chưa gắn hồ sơ sinh viên.');
        }

        const eligible = await tx.eligibleVoter.findUnique({
          where: {
            electionId_studentId: {
              electionId: params.electionId,
              studentId: student.id,
            },
          },
          select: { id: true, isEligible: true },
        });

        if (!eligible || !eligible.isEligible) {
          throw new ConflictError(
            'Bạn không nằm trong danh sách cử tri hợp lệ của cuộc bầu cử này.',
          );
        }

        await tx.voterParticipation.createMany({
          data: {
            electionId: params.electionId, eligibleVoterId: eligible.id,
            issuedBucket: params.issuedBucket, requestHash: params.requestHash,
          },
          skipDuplicates: true,
        });
        const participation = await tx.voterParticipation.findUnique({
          where: { eligibleVoterId: eligible.id },
        });
        if (participation?.requestHash !== params.requestHash) {
          throw new ConflictError('Bạn đã được cấp chứng thực bỏ phiếu cho cuộc bầu cử này.');
        }

        return { eligibleVoterId: eligible.id };
      },
    );
  }

  async findReceiptByCiphertextHash(
    ciphertextHash: string,
  ): Promise<BallotReceiptRecord | null> {
    return prisma.ballot.findUnique({
      where: { ciphertextHash },
      select: {
        electionId: true,
        ciphertextHash: true,
        receivedBucket: true,
      },
    });
  }

  async castBallotTx(params: {
    electionId: string;
    tokenHash: string;
    ciphertext: Buffer;
    ciphertextHash: string;
    bucket: Date;
  }): Promise<BallotReceiptRecord> {
    return prisma.$transaction(async (tx) => {
      await lockOpenElection(tx, params.electionId);
      const contests = await tx.contest.findMany({
        where: { electionId: params.electionId },
        include: { candidates: { where: { isActive: true }, select: { id: true } } },
      });
      let payload;
      try {
        payload = JSON.parse(params.ciphertext.toString('utf8'));
      } catch {
        throw new ValidationError('Nội dung lá phiếu không hợp lệ.');
      }
      const selections = payload?.selectionsByContest;
      if (payload?.electionId !== params.electionId || !selections || typeof selections !== 'object'
        || Object.keys(selections).length !== contests.length || !contests.length) {
        throw new ValidationError('Lá phiếu không khớp với các hạng mục của cuộc bầu cử.');
      }
      for (const contest of contests) {
        const choices = selections[contest.id];
        const allowed = new Set(contest.candidates.map(({ id }) => id));
        if (!Array.isArray(choices) || choices.length > contest.maxSelections
          || (choices.length > 0 && choices.length < contest.minSelections)
          || new Set(choices).size !== choices.length || choices.some((choice) => !allowed.has(choice))) {
          throw new ValidationError(`Lựa chọn không hợp lệ ở hạng mục "${contest.title}".`);
        }
      }
      const spent = await tx.spentToken.createMany({
          data: {
            tokenHash: params.tokenHash,
            electionId: params.electionId,
            spentBucket: params.bucket,
          },
          skipDuplicates: true,
      });
      if (!spent.count) {
        const receipt = await tx.ballot.findUnique({ where: { ciphertextHash: params.ciphertextHash } });
        if (receipt?.electionId === params.electionId) {
          const { electionId, ciphertextHash, receivedBucket } = receipt;
          return { electionId, ciphertextHash, receivedBucket };
        }
        throw new ConflictError('Chứng thực bỏ phiếu này đã được sử dụng.');
      }

      return tx.ballot.create({
        data: {
          electionId: params.electionId,
          ciphertext: new Uint8Array(sealBallot(params.ciphertext, params.electionId)),
          ciphertextHash: params.ciphertextHash,
          receivedBucket: params.bucket,
        },
        select: {
          electionId: true,
          ciphertextHash: true,
          receivedBucket: true,
        },
      });
    });
  }
}
