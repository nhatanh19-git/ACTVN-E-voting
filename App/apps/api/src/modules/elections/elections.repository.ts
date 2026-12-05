import { prisma } from '../../core/db.js';
import { ConflictError } from '../../core/errors.js';
import { AuditService } from '../audit/audit.service.js';
import { PrismaAuditRepository } from '../audit/audit.repository.js';

export type ElectionState =
  | 'DRAFT'
  | 'LOCKED'
  | 'OPEN'
  | 'CLOSED'
  | 'TALLYING'
  | 'PENDING_PUBLISH'
  | 'PUBLISHED'
  | 'ARCHIVED'
  | 'CANCELLED';

export interface ContestRecord {
  id: string;
  electionId: string;
  title: string;
  seats: number;
  minSelections: number;
  maxSelections: number;
  displayOrder: number;
}

export interface ElectionRecord {
  id: string;
  code: string;
  title: string;
  electionType: string;
  state: ElectionState;
  openAt: Date;
  closeAt: Date;
  publicKey: string | null;
  blindSignPublicKey: string | null;
  configHash: string | null;
  disclosureLevel: string;
  minGroupSizeK: number;
  version: number;
  createdBy: string;
  contests?: ContestRecord[];
}

export interface ApprovalRecord {
  id: string;
  electionId: string;
  approvalType: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
  requestedBy: string;
  decidedBy: string | null;
  payloadHash: string;
  reason: string | null;
}

export interface ElectionsRepository {
  listByUser(userId: string): Promise<ElectionRecord[]>;
  findById(id: string): Promise<ElectionRecord | null>;
  findByCode(code: string): Promise<ElectionRecord | null>;
  create(data: {
    code: string;
    title: string;
    electionType: string;
    openAt: Date;
    closeAt: Date;
    disclosureLevel: string;
    minGroupSizeK: number;
    createdBy: string;
  }): Promise<ElectionRecord>;
  updateConfigWithVersion(
    id: string,
    expectedVersion: number,
    data: {
      title: string;
      openAt: Date;
      closeAt: Date;
      disclosureLevel: string;
      minGroupSizeK: number;
      publicKey?: string;
      blindSignPublicKey?: string;
    },
  ): Promise<ElectionRecord | null>;
  updateState(
    id: string,
    state: ElectionState,
    configHash?: string,
    actorUserId?: string,
  ): Promise<ElectionRecord>;
  createContest(
    electionId: string,
    data: {
      title: string;
      seats: number;
      minSelections: number;
      maxSelections: number;
      displayOrder: number;
    },
  ): Promise<ContestRecord>;
  createApproval(data: {
    electionId: string;
    approvalType: string;
    requestedBy: string;
    payloadHash: string;
    reason?: string;
  }): Promise<ApprovalRecord>;
  findApprovalById(id: string): Promise<ApprovalRecord | null>;
  decideApproval(
    id: string,
    data: {
      status: 'APPROVED' | 'REJECTED';
      decidedBy: string;
      reason: string;
    },
  ): Promise<ApprovalRecord>;
}

export class PrismaElectionsRepository implements ElectionsRepository {
  async listByUser(userId: string): Promise<ElectionRecord[]> {
    const admin = await prisma.userRole.findFirst({
      where: { userId, revokedAt: null, electionId: null, role: { code: 'SYSTEM_ADMIN' } },
    });
    const eligible = await prisma.eligibleVoter.findMany({
      where: { isEligible: true, student: { userId, status: 'ACTIVE' } },
      select: { electionId: true },
    });
    return prisma.election.findMany({
      where: admin ? {} : { OR: [
        { roles: { some: { userId, revokedAt: null } } },
        { id: { in: eligible.map((row) => row.electionId) }, state: { not: 'DRAFT' } },
      ] },
      include: { contests: { orderBy: { displayOrder: 'asc' } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findById(id: string): Promise<ElectionRecord | null> {
    return prisma.election.findUnique({
      where: { id },
      include: { contests: { orderBy: { displayOrder: 'asc' } } },
    });
  }

  async findByCode(code: string): Promise<ElectionRecord | null> {
    return prisma.election.findUnique({ where: { code } });
  }

  async create(data: {
    code: string;
    title: string;
    electionType: string;
    openAt: Date;
    closeAt: Date;
    disclosureLevel: string;
    minGroupSizeK: number;
    createdBy: string;
  }): Promise<ElectionRecord> {
    return prisma.election.create({
      data: {
        ...data,
        blindSignPublicKey: 'actvn-demo-hmac-v1',
        roles: { create: {
          user: { connect: { id: data.createdBy } },
          assigner: { connect: { id: data.createdBy } },
          role: { connect: { code: 'COMMITTEE' } },
          basisReference: 'Người tạo cuộc bầu cử',
        } },
      },
      include: { contests: true },
    });
  }

  async updateConfigWithVersion(
    id: string,
    expectedVersion: number,
    data: {
      title: string;
      openAt: Date;
      closeAt: Date;
      disclosureLevel: string;
      minGroupSizeK: number;
      publicKey?: string;
      blindSignPublicKey?: string;
    },
  ): Promise<ElectionRecord | null> {
    const res = await prisma.election.updateMany({
      where: { id, version: expectedVersion, state: 'DRAFT' },
      data: {
        ...data,
        version: { increment: 1 },
      },
    });
    if (res.count === 0) return null;
    return this.findById(id);
  }

  async updateState(
    id: string,
    state: ElectionState,
    configHash?: string,
    actorUserId?: string,
  ): Promise<ElectionRecord> {
    return prisma.$transaction(async (tx) => {
      const updated = await tx.election.update({
        where: { id, state: state === 'OPEN' ? 'LOCKED' : state === 'CLOSED' ? 'OPEN' : 'DRAFT' },
        data: { state, configHash, version: { increment: 1 } },
        include: { contests: true },
      });
      if (actorUserId) {
        const audit = new AuditService(new PrismaAuditRepository(tx));
        await audit.logEvent({
          electionId: id, actorUserId, eventType: state === 'OPEN' ? 'ELECTION_OPENED' : 'ELECTION_CLOSED',
          targetType: 'ELECTION', targetId: id,
        });
      }
      return updated;
    });
  }

  async createContest(
    electionId: string,
    data: {
      title: string;
      seats: number;
      minSelections: number;
      maxSelections: number;
      displayOrder: number;
    },
  ): Promise<ContestRecord> {
    return prisma.$transaction(async (tx) => {
      const election = await tx.election.updateMany({
        where: { id: electionId, state: 'DRAFT' },
        data: { version: { increment: 1 } },
      });
      if (!election.count) throw new ConflictError('Cuộc bầu cử đã khóa cấu hình.');
      const last = await tx.contest.aggregate({ where: { electionId }, _max: { displayOrder: true } });
      return tx.contest.create({
        data: { ...data, electionId, displayOrder: (last._max.displayOrder ?? 0) + 1 },
      });
    });
  }

  async createApproval(data: {
    electionId: string;
    approvalType: string;
    requestedBy: string;
    payloadHash: string;
    reason?: string;
  }): Promise<ApprovalRecord> {
    return prisma.approval.create({
      data: {
        electionId: data.electionId,
        approvalType: data.approvalType as any,
        requestedBy: data.requestedBy,
        payloadHash: data.payloadHash,
        reason: data.reason ?? null,
      },
    });
  }

  async findApprovalById(id: string): Promise<ApprovalRecord | null> {
    return prisma.approval.findUnique({ where: { id } });
  }

  async decideApproval(
    id: string,
    data: {
      status: 'APPROVED' | 'REJECTED';
      decidedBy: string;
      reason: string;
    },
  ): Promise<ApprovalRecord> {
    return prisma.approval.update({
      where: { id },
      data: {
        status: data.status,
        decidedBy: data.decidedBy,
        reason: data.reason,
        decidedAt: new Date(),
      },
    });
  }
}
