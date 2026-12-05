import { beforeEach, describe, expect, it } from 'vitest';
import {
  ConflictError,
  ForbiddenError,
  ValidationError,
} from '../../core/errors.js';
import type {
  AccessRepository,
  RoleAssignmentRecord,
} from './access.repository.js';
import { AccessService } from './access.service.js';
import type { RoleCode } from './access.validation.js';

class InMemoryAccessRepository implements AccessRepository {
  assignments: RoleAssignmentRecord[] = [];
  roleIds: Record<RoleCode, string> = {
    VOTER: 'role-voter',
    COMMITTEE: 'role-committee',
    SUPERVISOR: 'role-supervisor',
    SYSTEM_ADMIN: 'role-admin',
  };

  async findActiveRolesForUser(
    userId: string,
    electionId?: string | null,
  ): Promise<RoleAssignmentRecord[]> {
    return this.assignments.filter((a) => {
      if (a.userId !== userId || a.revokedAt !== null) return false;
      if (electionId === undefined) return true;
      return a.electionId === electionId || a.electionId === null;
    });
  }

  async findRoleIdByCode(code: RoleCode): Promise<string | null> {
    return this.roleIds[code] ?? null;
  }

  async createAssignment(data: {
    userId: string;
    roleId: string;
    electionId: string | null;
    basisReference: string | null;
    assignedBy: string;
  }): Promise<RoleAssignmentRecord> {
    const code = (Object.entries(this.roleIds).find(
      ([, id]) => id === data.roleId,
    )?.[0] ?? 'VOTER') as RoleCode;

    const rec: RoleAssignmentRecord = {
      id: `ra-${this.assignments.length + 1}`,
      userId: data.userId,
      roleCode: code,
      electionId: data.electionId,
      basisReference: data.basisReference,
      assignedBy: data.assignedBy,
      assignedAt: new Date(),
      revokedAt: null,
    };
    this.assignments.push(rec);
    return rec;
  }

  async revokeAssignment(assignmentId: string): Promise<boolean> {
    const found = this.assignments.find(
      (a) => a.id === assignmentId && a.revokedAt === null,
    );
    if (!found) return false;
    found.revokedAt = new Date();
    return true;
  }

  async listAssignmentsByElection(
    electionId: string,
  ): Promise<RoleAssignmentRecord[]> {
    return this.assignments.filter(
      (a) => a.electionId === electionId && a.revokedAt === null,
    );
  }
}

const ADMIN_ID = '00000000-0000-0000-0000-000000000001';
const USER_A = '00000000-0000-0000-0000-000000000002';
const ELECTION_1 = '00000000-0000-0000-0000-000000000010';

describe('AccessService (RBAC & Separation of Duties)', () => {
  let repo: InMemoryAccessRepository;
  let service: AccessService;

  beforeEach(() => {
    repo = new InMemoryAccessRepository();
    service = new AccessService(repo);
  });

  it('chặn Admin tự gán quyền cho chính mình (SoD-05)', async () => {
    await expect(
      service.assignRole(ADMIN_ID, {
        userId: ADMIN_ID,
        roleCode: 'SYSTEM_ADMIN',
        electionId: null,
      }),
    ).rejects.toThrow(ForbiddenError);
  });

  it('bắt buộc có basisReference khi gán COMMITTEE hoặc SUPERVISOR', async () => {
    await expect(
      service.assignRole(ADMIN_ID, {
        userId: USER_A,
        roleCode: 'COMMITTEE',
        electionId: ELECTION_1,
      }),
    ).rejects.toThrow(ValidationError);
  });

  it('chặn một tài khoản giữ cả COMMITTEE và SUPERVISOR trong cùng cuộc bầu cử (SoD-01)', async () => {
    await service.assignRole(ADMIN_ID, {
      userId: USER_A,
      roleCode: 'COMMITTEE',
      electionId: ELECTION_1,
      basisReference: 'QD-101/HV',
    });

    await expect(
      service.assignRole(ADMIN_ID, {
        userId: USER_A,
        roleCode: 'SUPERVISOR',
        electionId: ELECTION_1,
        basisReference: 'QD-102/HV',
      }),
    ).rejects.toThrow(ConflictError);
  });

  it('chặn SYSTEM_ADMIN giữ vai trò nghiệp vụ trong cuộc bầu cử (SoD-03)', async () => {
    await service.assignRole(ADMIN_ID, {
      userId: USER_A,
      roleCode: 'SYSTEM_ADMIN',
      electionId: null,
    });

    await expect(
      service.assignRole(ADMIN_ID, {
        userId: USER_A,
        roleCode: 'COMMITTEE',
        electionId: ELECTION_1,
        basisReference: 'QD-103/HV',
      }),
    ).rejects.toThrow(ConflictError);
  });

  it('kiểm tra hasAnyRole đúng theo phạm vi cuộc bầu cử', async () => {
    await service.assignRole(ADMIN_ID, {
      userId: USER_A,
      roleCode: 'COMMITTEE',
      electionId: ELECTION_1,
      basisReference: 'QD-104/HV',
    });

    await expect(
      service.hasAnyRole(USER_A, ['COMMITTEE'], ELECTION_1),
    ).resolves.toBe(true);
    await expect(
      service.hasAnyRole(USER_A, ['SUPERVISOR'], ELECTION_1),
    ).resolves.toBe(false);
  });
});
