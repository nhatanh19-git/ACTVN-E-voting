import { prisma } from '../../core/db.js';
import type { Prisma } from '@prisma/client';

export interface AuditLogRecord {
  seq: bigint;
  electionId: string | null;
  actorUserId: string | null;
  eventType: string;
  targetType: string | null;
  targetId: string | null;
  payload: Record<string, unknown>;
  prevHash: string;
  recordHash: string;
  createdAt: Date;
}

export interface AuditRepository {
  appendWithHashChain(
    computeRecord: (prevHash: string) => {
      electionId: string | null;
      actorUserId: string | null;
      eventType: string;
      targetType: string | null;
      targetId: string | null;
      payload: Record<string, unknown>;
      prevHash: string;
      recordHash: string;
    },
  ): Promise<AuditLogRecord>;
  list(params: {
    electionId?: string;
    eventType?: string;
    limit: number;
  }): Promise<AuditLogRecord[]>;
  listAllOrderedAsc(electionId?: string): Promise<AuditLogRecord[]>;
}

const GENESIS_HASH = '0'.repeat(64);

export class PrismaAuditRepository implements AuditRepository {
  constructor(private readonly transaction?: Prisma.TransactionClient) {}

  async appendWithHashChain(
    computeRecord: (prevHash: string) => {
      electionId: string | null;
      actorUserId: string | null;
      eventType: string;
      targetType: string | null;
      targetId: string | null;
      payload: Record<string, unknown>;
      prevHash: string;
      recordHash: string;
    },
  ): Promise<AuditLogRecord> {
    const append = async (tx: Prisma.TransactionClient) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(914732)`;
      const last = await tx.auditLog.findFirst({
        orderBy: { seq: 'desc' },
        select: { recordHash: true },
      });

      const prevHash = last?.recordHash ?? GENESIS_HASH;
      const data = computeRecord(prevHash);

      const created = await tx.auditLog.create({
        data: {
          electionId: data.electionId,
          actorUserId: data.actorUserId,
          eventType: data.eventType,
          targetType: data.targetType,
          targetId: data.targetId,
          payload: data.payload as any,
          prevHash: data.prevHash,
          recordHash: data.recordHash,
        },
      });

      return {
        ...created,
        payload: (created.payload ?? {}) as Record<string, unknown>,
      };
    };
    return this.transaction ? append(this.transaction) : prisma.$transaction(append);
  }

  async list(params: {
    electionId?: string;
    eventType?: string;
    limit: number;
  }): Promise<AuditLogRecord[]> {
    const rows = await prisma.auditLog.findMany({
      where: {
        ...(params.electionId ? { electionId: params.electionId } : {}),
        ...(params.eventType ? { eventType: params.eventType } : {}),
      },
      take: params.limit,
      orderBy: { seq: 'desc' },
    });
    return rows.map((r) => ({
      ...r,
      payload: (r.payload ?? {}) as Record<string, unknown>,
    }));
  }

  async listAllOrderedAsc(electionId?: string): Promise<AuditLogRecord[]> {
    const rows = await prisma.auditLog.findMany({
      where: electionId ? { electionId } : undefined,
      orderBy: { seq: 'asc' },
    });
    return rows.map((r) => ({
      ...r,
      payload: (r.payload ?? {}) as Record<string, unknown>,
    }));
  }
}
