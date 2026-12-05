import { beforeEach, describe, expect, it } from 'vitest';
import type { AuditLogRecord, AuditRepository } from './audit.repository.js';
import { AuditService } from './audit.service.js';

class InMemoryAuditRepository implements AuditRepository {
  logs: AuditLogRecord[] = [];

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
    const prevHash =
      this.logs.length > 0
        ? this.logs[this.logs.length - 1].recordHash
        : '0'.repeat(64);
    const data = computeRecord(prevHash);
    const rec: AuditLogRecord = {
      seq: BigInt(this.logs.length + 1),
      ...data,
      createdAt: new Date(),
    };
    this.logs.push(rec);
    return rec;
  }

  async list(params: {
    electionId?: string;
    eventType?: string;
    limit: number;
  }): Promise<AuditLogRecord[]> {
    return this.logs
      .filter(
        (l) =>
          (!params.electionId || l.electionId === params.electionId) &&
          (!params.eventType || l.eventType === params.eventType),
      )
      .slice(-params.limit)
      .reverse();
  }

  async listAllOrderedAsc(): Promise<AuditLogRecord[]> {
    return this.logs;
  }
}

describe('AuditService (Hash-Chained Logs & Payload Scrubbing)', () => {
  let repo: InMemoryAuditRepository;
  let service: AuditService;

  beforeEach(() => {
    repo = new InMemoryAuditRepository();
    service = new AuditService(repo);
  });

  it('nối chuỗi băm liên tiếp và xác minh toàn vẹn thành công', async () => {
    await service.logEvent({
      electionId: 'el-1',
      actorUserId: 'u-1',
      eventType: 'ELECTION_LOCKED',
      payload: { configHash: 'abc123' },
    });
    await service.logEvent({
      electionId: 'el-1',
      actorUserId: 'u-2',
      eventType: 'ELECTION_OPENED',
    });

    const check = await service.verifyIntegrity();
    expect(check).toEqual({ valid: true, checkedCount: 2 });
    expect(repo.logs[1].prevHash).toBe(repo.logs[0].recordHash);
  });

  it('phát hiện giả mạo khi bản ghi trong chuỗi bị chỉnh sửa', async () => {
    await service.logEvent({
      electionId: 'el-1',
      eventType: 'ELECTION_LOCKED',
      payload: { count: 10 },
    });
    await service.logEvent({
      electionId: 'el-1',
      eventType: 'ELECTION_OPENED',
    });

    // Giả lập sửa dữ liệu trái phép
    repo.logs[0].payload = { count: 999 };

    const check = await service.verifyIntegrity();
    expect(check.valid).toBe(false);
    expect(check.brokenAtSeq).toBe('1');
  });

  it('loại bỏ các trường nhạy cảm (password, token, choices, ip) khỏi payload log', async () => {
    const rec = await service.logEvent({
      electionId: 'el-1',
      eventType: 'BALLOT_BATCH_ACCEPTED',
      payload: {
        batchCount: 25,
        token: 'secret-token',
        choices: ['cand-1'],
        password: 'secret',
        ip: '10.0.0.5',
      },
    });

    expect(rec.payload).toEqual({ batchCount: 25 });
  });
});
