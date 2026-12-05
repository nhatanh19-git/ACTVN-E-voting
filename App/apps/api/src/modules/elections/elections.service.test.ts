import { beforeEach, describe, expect, it } from 'vitest';
import {
  ConflictError,
  ForbiddenError,
  ValidationError,
} from '../../core/errors.js';
import type {
  ApprovalRecord,
  ContestRecord,
  ElectionRecord,
  ElectionState,
  ElectionsRepository,
} from './elections.repository.js';
import { ElectionsService } from './elections.service.js';

class InMemoryElectionsRepository implements ElectionsRepository {
  elections: ElectionRecord[] = [];
  approvals: ApprovalRecord[] = [];

  async listByUser(): Promise<ElectionRecord[]> {
    return this.elections;
  }

  async findById(id: string): Promise<ElectionRecord | null> {
    return this.elections.find((e) => e.id === id) ?? null;
  }

  async findByCode(code: string): Promise<ElectionRecord | null> {
    return this.elections.find((e) => e.code === code) ?? null;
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
    const rec: ElectionRecord = {
      id: `el-${this.elections.length + 1}`,
      ...data,
      state: 'DRAFT',
      publicKey: null,
      blindSignPublicKey: null,
      configHash: null,
      version: 1,
      contests: [],
    };
    this.elections.push(rec);
    return rec;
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
    const el = this.elections.find(
      (e) => e.id === id && e.version === expectedVersion && e.state === 'DRAFT',
    );
    if (!el) return null;
    Object.assign(el, data);
    el.version += 1;
    return el;
  }

  async updateState(
    id: string,
    state: ElectionState,
    configHash?: string,
  ): Promise<ElectionRecord> {
    const el = this.elections.find((e) => e.id === id)!;
    el.state = state;
    if (configHash) el.configHash = configHash;
    el.version += 1;
    return el;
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
    const el = this.elections.find((e) => e.id === electionId)!;
    const contest: ContestRecord = {
      id: `ct-${(el.contests?.length ?? 0) + 1}`,
      electionId,
      ...data,
    };
    el.contests = [...(el.contests ?? []), contest];
    return contest;
  }

  async createApproval(data: {
    electionId: string;
    approvalType: string;
    requestedBy: string;
    payloadHash: string;
    reason?: string;
  }): Promise<ApprovalRecord> {
    const rec: ApprovalRecord = {
      id: `apr-${this.approvals.length + 1}`,
      electionId: data.electionId,
      approvalType: data.approvalType,
      status: 'PENDING',
      requestedBy: data.requestedBy,
      decidedBy: null,
      payloadHash: data.payloadHash,
      reason: data.reason ?? null,
    };
    this.approvals.push(rec);
    return rec;
  }

  async findApprovalById(id: string): Promise<ApprovalRecord | null> {
    return this.approvals.find((a) => a.id === id) ?? null;
  }

  async decideApproval(
    id: string,
    data: {
      status: 'APPROVED' | 'REJECTED';
      decidedBy: string;
      reason: string;
    },
  ): Promise<ApprovalRecord> {
    const apr = this.approvals.find((a) => a.id === id)!;
    apr.status = data.status;
    apr.decidedBy = data.decidedBy;
    apr.reason = data.reason;
    return apr;
  }
}

describe('ElectionsService (State Machine, Optimistic Lock & SoD-04)', () => {
  let repo: InMemoryElectionsRepository;
  let service: ElectionsService;

  beforeEach(() => {
    repo = new InMemoryElectionsRepository();
    service = new ElectionsService(repo);
  });

  it('chặn đề nghị LOCK_CONFIG nếu thiếu publicKey hoặc thiếu Contest', async () => {
    const el = await service.createElection('comm-1', {
      code: 'BCH-2026',
      title: 'Bầu cử BCH Đoàn',
      electionType: 'BCH_DOAN',
      openAt: new Date('2026-12-10T08:00:00Z'),
      closeAt: new Date('2026-12-12T17:00:00Z'),
      disclosureLevel: 'M1',
      minGroupSizeK: 5,
    });

    await expect(
      service.requestApproval(el.id, 'comm-1', { approvalType: 'LOCK_CONFIG' }),
    ).rejects.toThrow(ValidationError);
  });

  it('thực hiện phê duyệt hai bên LOCK_CONFIG -> LOCKED -> OPEN -> CLOSED và chặn tự duyệt (SoD-04)', async () => {
    const el = await service.createElection('comm-1', {
      code: 'BCH-2026',
      title: 'Bầu cử BCH Đoàn',
      electionType: 'BCH_DOAN',
      openAt: new Date('2026-12-10T08:00:00Z'),
      closeAt: new Date(Math.max(Date.now(), Date.parse('2026-12-10T08:00:00Z')) + 7 * 86_400_000),
      disclosureLevel: 'M1',
      minGroupSizeK: 5,
    });

    await service.updateConfig(el.id, {
      title: 'Bầu cử BCH Đoàn Khóa XI',
      openAt: el.openAt,
      closeAt: el.closeAt,
      disclosureLevel: 'M1',
      minGroupSizeK: 5,
      publicKey: 'rsa-pub-key-1234567890',
      blindSignPublicKey: 'rsa-blind-pub-key-1234567890',
      version: 1,
    });

    await service.addContest(el.id, {
      title: 'Ủy viên BCH',
      seats: 5,
      minSelections: 1,
      maxSelections: 5,
      displayOrder: 1,
    });

    const apr = await service.requestApproval(el.id, 'comm-1', {
      approvalType: 'LOCK_CONFIG',
    });

    // Chặn tự duyệt (SoD-04)
    await expect(
      service.decideApproval(apr.id, 'comm-1', {
        decision: 'APPROVED',
        reason: 'Tự duyệt',
      }),
    ).rejects.toThrow(ForbiddenError);

    // Supervisor duyệt
    await service.decideApproval(apr.id, 'sup-1', {
      decision: 'APPROVED',
      reason: 'Đã kiểm tra đầy đủ tham số quy chế.',
    });

    const locked = await service.getById(el.id);
    expect(locked.state).toBe('LOCKED');
    expect(locked.configHash).toHaveLength(64);

    // Không cho sửa cấu hình khi đã LOCKED
    await expect(
      service.updateConfig(el.id, {
        title: 'Sửa trái phép',
        openAt: el.openAt,
        closeAt: el.closeAt,
        disclosureLevel: 'M1',
        minGroupSizeK: 5,
        version: locked.version,
      }),
    ).rejects.toThrow(ConflictError);

    const opened = await service.openElection(el.id);
    expect(opened.state).toBe('OPEN');

    const closed = await service.closeElection(el.id);
    expect(closed.state).toBe('CLOSED');
  });

  it('phát hiện xung đột optimistic lock khi version cũ', async () => {
    const el = await service.createElection('comm-1', {
      code: 'LOP-2026',
      title: 'Bầu lớp trưởng',
      electionType: 'LOP_TRUONG',
      openAt: new Date('2026-12-10T08:00:00Z'),
      closeAt: new Date('2026-12-11T17:00:00Z'),
      disclosureLevel: 'M0',
      minGroupSizeK: 5,
    });

    await service.updateConfig(el.id, {
      title: 'Bầu lớp trưởng AT18A',
      openAt: el.openAt,
      closeAt: el.closeAt,
      disclosureLevel: 'M0',
      minGroupSizeK: 5,
      version: 1,
    });

    await expect(
      service.updateConfig(el.id, {
        title: 'Ghi đè bản cũ',
        openAt: el.openAt,
        closeAt: el.closeAt,
        disclosureLevel: 'M0',
        minGroupSizeK: 5,
        version: 1,
      }),
    ).rejects.toThrow(ConflictError);
  });
});
