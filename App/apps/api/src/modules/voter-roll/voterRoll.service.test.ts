import { beforeEach, describe, expect, it } from 'vitest';
import { ConflictError } from '../../core/errors.js';
import type { ElectionState } from '../elections/elections.repository.js';
import type {
  EligibleVoterRecord,
  UnitSummaryRecord,
  VoterRollRepository,
} from './voterRoll.repository.js';
import { VoterRollService } from './voterRoll.service.js';

class InMemoryVoterRollRepository implements VoterRollRepository {
  electionStates: Record<string, ElectionState> = { 'el-1': 'DRAFT' };
  students = [
    { id: 'stu-1', studentCode: 'AT180101', fullName: 'Lê Minh Tuấn', userId: 'u-1' },
    { id: 'stu-2', studentCode: 'AT180102', fullName: 'Phạm Văn Hùng', userId: 'u-2' },
  ];
  voters: EligibleVoterRecord[] = [];

  async getElectionState(electionId: string): Promise<ElectionState | null> {
    return this.electionStates[electionId] ?? null;
  }

  async findStudentsByCodes(
    codes: string[],
  ): Promise<{ id: string; studentCode: string }[]> {
    return this.students
      .filter((s) => codes.includes(s.studentCode))
      .map(({ id, studentCode }) => ({ id, studentCode }));
  }

  async findExistingStudentIdsInElection(
    electionId: string,
  ): Promise<Set<string>> {
    return new Set(
      this.voters
        .filter((v) => v.electionId === electionId)
        .map((v) => v.studentId),
    );
  }

  async insertBatch(
    electionId: string,
    rows: { studentId: string; unitSnapshot: string }[],
  ): Promise<number> {
    for (const r of rows) {
      const stu = this.students.find((s) => s.id === r.studentId)!;
      this.voters.push({
        id: `ev-${this.voters.length + 1}`,
        electionId,
        studentId: r.studentId,
        studentCode: stu.studentCode,
        fullName: stu.fullName,
        unitSnapshot: r.unitSnapshot,
        isEligible: true,
        credentialIssued: false,
      });
    }
    return rows.length;
  }

  async listByElection(params: {
    electionId: string;
    limit: number;
  }): Promise<EligibleVoterRecord[]> {
    return this.voters
      .filter((v) => v.electionId === params.electionId)
      .slice(0, params.limit);
  }

  async getUnitSummary(electionId: string): Promise<UnitSummaryRecord[]> {
    const grouped = new Map<string, UnitSummaryRecord>();
    for (const v of this.voters.filter((x) => x.electionId === electionId)) {
      const cur = grouped.get(v.unitSnapshot) ?? {
        unitSnapshot: v.unitSnapshot,
        eligibleCount: 0,
        credentialsIssued: 0,
      };
      cur.eligibleCount += 1;
      if (v.credentialIssued) cur.credentialsIssued += 1;
      grouped.set(v.unitSnapshot, cur);
    }
    return Array.from(grouped.values());
  }

  async checkEligibilityByUserId(
    electionId: string,
    userId: string,
  ): Promise<{ isEligible: boolean; credentialIssued: boolean } | null> {
    const stu = this.students.find((s) => s.userId === userId);
    if (!stu) return null;
    const found = this.voters.find(
      (v) => v.electionId === electionId && v.studentId === stu.id,
    );
    if (!found) return { isEligible: false, credentialIssued: false };
    return {
      isEligible: found.isEligible,
      credentialIssued: found.credentialIssued,
    };
  }
}

describe('VoterRollService', () => {
  let repo: InMemoryVoterRollRepository;
  let service: VoterRollService;

  beforeEach(() => {
    repo = new InMemoryVoterRollRepository();
    service = new VoterRollService(repo);
  });

  it('nhập danh sách cử tri, lọc mã không tồn tại/trùng và che tên khi hiển thị', async () => {
    const report = await service.importVoters('el-1', {
      entries: [
        { studentCode: 'at180101', unitSnapshot: 'Lớp AT18A' },
        { studentCode: 'AT180101', unitSnapshot: 'Lớp AT18A' },
        { studentCode: 'UNKNOWN99', unitSnapshot: 'Lớp AT18A' },
      ],
    });

    expect(report.insertedCount).toBe(1);
    expect(report.skippedCount).toBe(2);
    expect(report.errors).toHaveLength(2);

    const list = await service.listVoters('el-1', { limit: 50 });
    expect(list).toHaveLength(1);
    expect(list[0].maskedName).toBe('Lê M*** T***');
  });

  it('chặn nhập danh sách cử tri sau khi đã khóa cấu hình', async () => {
    repo.electionStates['el-1'] = 'LOCKED';

    await expect(
      service.importVoters('el-1', {
        entries: [{ studentCode: 'AT180101', unitSnapshot: 'Lớp AT18A' }],
      }),
    ).rejects.toThrow(ConflictError);
  });

  it('kiểm tra tư cách cử tri theo userId (chống IDOR)', async () => {
    await service.importVoters('el-1', {
      entries: [{ studentCode: 'AT180101', unitSnapshot: 'Lớp AT18A' }],
    });

    await expect(service.checkMyEligibility('el-1', 'u-1')).resolves.toEqual({
      isEligible: true,
      credentialIssued: false,
    });
    await expect(service.checkMyEligibility('el-1', 'u-2')).resolves.toEqual({
      isEligible: false,
      credentialIssued: false,
    });
  });
});
