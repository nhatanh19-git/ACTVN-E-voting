import { randomUUID } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { sha256Hex } from '../../core/crypto.js';
import { prisma } from '../../core/db.js';
import { ConflictError, ForbiddenError, NotFoundError } from '../../core/errors.js';
import type { DecideApprovalInput, RequestApprovalInput } from './elections.validation.js';
import { readBallot } from '../voting/ballotStorage.js';
import { AuditService } from '../audit/audit.service.js';
import { PrismaAuditRepository } from '../audit/audit.repository.js';

type Tx = Prisma.TransactionClient;
const portfolio = { contests: { orderBy: { id: 'asc' as const }, include: {
  candidates: { where: { isActive: true }, orderBy: { id: 'asc' as const } },
} } };
const requiredState = { LOCK_CONFIG: 'DRAFT', TALLY_START: 'CLOSED', PUBLISH: 'PENDING_PUBLISH' } as const;

async function lockElection(tx: Tx, id: string) {
  await tx.$queryRaw`SELECT id FROM core.elections WHERE id = ${id}::uuid FOR UPDATE`;
  const election = await tx.election.findUnique({ where: { id }, include: portfolio });
  if (!election) throw new NotFoundError('Không tìm thấy cuộc bầu cử.');
  return election;
}

function merkleRoot(leaves: string[]): string {
  if (!leaves.length) return sha256Hex('');
  while (leaves.length > 1) {
    const parents: string[] = [];
    for (let i = 0; i < leaves.length; i += 2) {
      parents.push(sha256Hex(leaves[i] + (leaves[i + 1] ?? leaves[i])));
    }
    leaves = parents;
  }
  return leaves[0];
}

async function reconciliation(tx: Tx, electionId: string) {
  const credentialsIssued = await tx.voterParticipation.count({ where: { electionId } });
  const ballots = await tx.ballot.findMany({
    where: { electionId }, orderBy: { ciphertextHash: 'asc' },
    select: { ciphertextHash: true },
  });
  return {
    credentialsIssued,
    ballotsCast: ballots.length,
    merkleRoot: merkleRoot(ballots.map((ballot) => ballot.ciphertextHash)),
  };
}

async function snapshot(tx: Tx, election: Awaited<ReturnType<typeof lockElection>>, type: keyof typeof requiredState) {
  if (type === 'LOCK_CONFIG') {
    if (!election.contests.length || election.contests.some((contest) =>
      contest.candidates.length < Math.max(contest.seats, contest.minSelections))) {
      throw new ConflictError('Hãy thêm hạng mục và đủ ứng viên cho mỗi hạng mục trước khi khóa.');
    }
    const voters = await tx.eligibleVoter.findMany({
      where: { electionId: election.id, isEligible: true },
      orderBy: { id: 'asc' }, select: { studentId: true, unitSnapshot: true },
    });
    if (!voters.length) throw new ConflictError('Hãy nhập ít nhất một cử tri trước khi khóa.');
    return sha256Hex(JSON.stringify({ election, voters }));
  }
  if (type === 'TALLY_START') {
    const totals = await reconciliation(tx, election.id);
    if (totals.ballotsCast > totals.credentialsIssued) {
      throw new ConflictError('Đối soát R1 thất bại. Số phiếu vượt quá số chứng thực đã cấp.');
    }
    return sha256Hex(JSON.stringify(totals));
  }
  const result = await tx.electionResult.findFirst({
    where: { electionId: election.id, status: 'PRELIMINARY' },
    orderBy: { computedAt: 'desc' },
  });
  if (!result) throw new ConflictError('Chưa có kết quả sơ bộ để công bố.');
  return result.resultHash;
}

async function countBallots(tx: Tx, election: Awaited<ReturnType<typeof lockElection>>) {
  const electionId = election.id;
  const totals = await reconciliation(tx, electionId);
  const ballots = await tx.ballot.findMany({ where: { electionId }, select: { ciphertext: true } });
  const selections = ballots.map(({ ciphertext }) => {
    const plaintext = readBallot(ciphertext, electionId);
    try {
      const data = JSON.parse(plaintext.toString('utf8'));
      return data.electionId === electionId ? data.selectionsByContest : null;
    } catch {
      return null;
    }
  });
  const candidateResults: Prisma.CandidateResultCreateWithoutElectionResultInput[] = [];
  for (const contest of election.contests) {
    const votes = new Map(contest.candidates.map((candidate) => [candidate.id, 0]));
    let undervotes = 0;
    let overvotes = 0;
    for (const ballot of selections) {
      const choices: unknown = ballot ? ballot[contest.id] ?? [] : null;
      if (!Array.isArray(choices) || choices.length > contest.maxSelections ||
        new Set(choices).size !== choices.length || choices.some((choice) => !votes.has(choice))) {
        overvotes++;
      } else if (!choices.length || choices.length < contest.minSelections) {
        undervotes++;
      } else {
        for (const choice of choices) votes.set(choice, votes.get(choice)! + 1);
      }
    }
    const ranked = [...votes].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    for (const [candidateId, voteCount] of ranked) {
      const higher = ranked.filter((entry) => entry[1] > voteCount).length;
      const tied = ranked.filter((entry) => entry[1] === voteCount).length;
      const outcome = !voteCount || higher >= contest.seats ? 'NOT_ELECTED'
        : higher + tied > contest.seats ? 'NEEDS_DECISION' : 'ELECTED';
      candidateResults.push({
        contest: { connect: { id: contest.id } }, candidate: { connect: { id: candidateId } },
        selectionKind: 'CANDIDATE', voteCount, outcome,
      });
    }
    candidateResults.push(
      { contest: { connect: { id: contest.id } }, selectionKind: 'UNDERVOTE', voteCount: undervotes, outcome: 'STATISTIC' },
      { contest: { connect: { id: contest.id } }, selectionKind: 'OVERVOTE', voteCount: overvotes, outcome: 'STATISTIC' },
    );
  }
  await tx.electionResult.create({
    data: {
      electionId, tallyRunId: randomUUID(),
      totalCredentialsIssued: totals.credentialsIssued, totalBallotsCast: totals.ballotsCast,
      merkleRoot: totals.merkleRoot,
      tallyWorkerImageHash: sha256Hex('actvn-demo-tally-v1'),
      resultHash: sha256Hex(JSON.stringify({ electionId, totals, candidateResults })),
      candidateResults: { create: candidateResults },
    },
  });
}

export async function requestWorkflowApproval(electionId: string, userId: string, input: RequestApprovalInput) {
  const type = input.approvalType;
  if (type !== 'LOCK_CONFIG' && type !== 'TALLY_START' && type !== 'PUBLISH') {
    throw new ConflictError('Loại yêu cầu này chưa được hỗ trợ.');
  }
  return prisma.$transaction(async (tx) => {
    const election = await lockElection(tx, electionId);
    if (election.state !== requiredState[type]) throw new ConflictError('Trạng thái hiện tại chưa cho phép gửi yêu cầu này.');
    const payloadHash = await snapshot(tx, election, type);
    const pending = await tx.approval.findFirst({ where: { electionId, approvalType: type, status: 'PENDING' } });
    if (pending?.payloadHash === payloadHash) return pending;
    if (pending) await tx.approval.update({ where: { id: pending.id }, data: { status: 'CANCELLED' } });
    const request = await tx.approval.create({ data: {
      electionId, requestedBy: userId, approvalType: type, payloadHash, reason: input.reason,
    } });
    await new AuditService(new PrismaAuditRepository(tx)).logEvent({
      electionId, actorUserId: userId, eventType: `${type}_REQUESTED`, targetType: 'APPROVAL', targetId: request.id,
    });
    return request;
  });
}

export async function decideWorkflowApproval(electionId: string, approvalId: string, userId: string, input: DecideApprovalInput) {
  return prisma.$transaction(async (tx) => {
    const election = await lockElection(tx, electionId);
    const approval = await tx.approval.findFirst({ where: { id: approvalId, electionId } });
    if (!approval) throw new NotFoundError('Không tìm thấy yêu cầu phê duyệt.');
    if (approval.status !== 'PENDING') throw new ConflictError('Yêu cầu đã được xử lý.');
    if (approval.requestedBy === userId) throw new ForbiddenError('Bạn không thể duyệt yêu cầu của chính mình.');
    const type = approval.approvalType;
    if (input.decision === 'APPROVED') {
      if (type !== 'LOCK_CONFIG' && type !== 'TALLY_START' && type !== 'PUBLISH') {
        throw new ConflictError('Loại yêu cầu này chưa được hỗ trợ.');
      }
      if (election.state !== requiredState[type] || approval.payloadHash !== await snapshot(tx, election, type)) {
        throw new ConflictError('Dữ liệu đã thay đổi. Ban tổ chức cần gửi lại yêu cầu.');
      }
      if (type === 'TALLY_START') await countBallots(tx, election);
      if (type === 'PUBLISH') {
        await tx.electionResult.updateMany({
          where: { electionId, status: 'PRELIMINARY', resultHash: approval.payloadHash },
          data: { status: 'PUBLISHED', publishedAt: new Date() },
        });
      }
      await tx.election.update({ where: { id: electionId }, data: {
        state: type === 'LOCK_CONFIG' ? 'LOCKED' : type === 'TALLY_START' ? 'PENDING_PUBLISH' : 'PUBLISHED',
        configHash: type === 'LOCK_CONFIG' ? approval.payloadHash : undefined,
        blindSignPublicKey: type === 'LOCK_CONFIG' ? (election.blindSignPublicKey ?? 'actvn-demo-hmac-v1') : undefined,
        version: { increment: 1 },
      } });
    }
    const decided = await tx.approval.update({ where: { id: approvalId }, data: {
      status: input.decision, decidedBy: userId, reason: input.reason, decidedAt: new Date(),
    } });
    await new AuditService(new PrismaAuditRepository(tx)).logEvent({
      electionId, actorUserId: userId, eventType: `${type}_${input.decision}`, targetType: 'APPROVAL', targetId: approvalId,
      payload: { reason: input.reason },
    });
    return decided;
  }, { timeout: 30000 });
}

export function listWorkflowApprovals(electionId: string) {
  return prisma.approval.findMany({
    where: { electionId, status: { not: 'CANCELLED' } },
    include: { requester: { select: { username: true } } },
    orderBy: { requestedAt: 'desc' },
  });
}

export async function getReconciliation(electionId: string) {
  const election = await prisma.election.findUnique({ where: { id: electionId } });
  if (!election) throw new NotFoundError('Không tìm thấy cuộc bầu cử.');
  if (!['CLOSED', 'PENDING_PUBLISH', 'PUBLISHED'].includes(election.state)) {
    throw new ConflictError('Hãy đóng bỏ phiếu trước khi đối soát.');
  }
  const pending = await prisma.approval.findFirst({ where: {
    electionId, status: 'PENDING', approvalType: { in: ['TALLY_START', 'PUBLISH'] },
  } });
  return {
    ...await reconciliation(prisma, electionId), state: election.state,
    pendingApproval: pending?.approvalType ?? null,
  };
}

