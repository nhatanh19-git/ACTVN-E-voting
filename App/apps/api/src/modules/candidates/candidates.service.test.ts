import { beforeEach, describe, expect, it } from 'vitest';
import { ConflictError, NotFoundError } from '../../core/errors.js';
import type { ElectionState } from '../elections/elections.repository.js';
import type {
  CandidateRecord,
  CandidatesRepository,
} from './candidates.repository.js';
import { CandidatesService } from './candidates.service.js';

class InMemoryCandidatesRepository implements CandidatesRepository {
  electionStates: Record<string, ElectionState> = { 'el-1': 'DRAFT' };
  contestElectionMap: Record<string, string> = { 'ct-1': 'el-1' };
  studentUserMap: Record<string, string> = { 'stu-1': 'u-1', 'stu-2': 'u-2' };
  operationalRoles: Set<string> = new Set(['u-2:el-1']);
  candidates: CandidateRecord[] = [];

  async getElectionState(electionId: string): Promise<ElectionState | null> {
    return this.electionStates[electionId] ?? null;
  }

  async contestBelongsToElection(
    contestId: string,
    electionId: string,
  ): Promise<boolean> {
    return this.contestElectionMap[contestId] === electionId;
  }

  async findStudentUserId(studentId: string): Promise<string | null> {
    return this.studentUserMap[studentId] ?? null;
  }

  async hasOperationalRoleInElection(
    userId: string,
    electionId: string,
  ): Promise<boolean> {
    return this.operationalRoles.has(`${userId}:${electionId}`);
  }

  async listByElection(electionId: string): Promise<CandidateRecord[]> {
    return this.candidates.filter(
      (c) => this.contestElectionMap[c.contestId] === electionId && c.isActive,
    );
  }

  async findById(candidateId: string): Promise<CandidateRecord | null> {
    return this.candidates.find((c) => c.id === candidateId) ?? null;
  }

  async findDuplicateInContest(
    contestId: string,
    studentId: string,
  ): Promise<CandidateRecord | null> {
    return (
      this.candidates.find(
        (c) => c.contestId === contestId && c.studentId === studentId,
      ) ?? null
    );
  }

  async create(data: {
    contestId: string;
    studentId?: string;
    fullName: string;
    unitName?: string;
    bioSummary?: string;
    displayOrder: number;
  }): Promise<CandidateRecord> {
    const rec: CandidateRecord = {
      id: `cand-${this.candidates.length + 1}`,
      contestId: data.contestId,
      studentId: data.studentId ?? null,
      fullName: data.fullName,
      unitName: data.unitName ?? null,
      bioSummary: data.bioSummary ?? null,
      displayOrder: data.displayOrder,
      isActive: true,
    };
    this.candidates.push(rec);
    return rec;
  }

  async update(
    candidateId: string,
    data: {
      fullName?: string;
      unitName?: string;
      bioSummary?: string;
      displayOrder?: number;
    },
  ): Promise<CandidateRecord> {
    const c = this.candidates.find((item) => item.id === candidateId)!;
    Object.assign(c, data);
    return c;
  }

  async delete(candidateId: string): Promise<void> {
    this.candidates = this.candidates.filter((c) => c.id !== candidateId);
  }
}

describe('CandidatesService', () => {
  let repo: InMemoryCandidatesRepository;
  let service: CandidatesService;

  beforeEach(() => {
    repo = new InMemoryCandidatesRepository();
    service = new CandidatesService(repo);
  });

  it('thêm ứng viên thành công khi cuộc bầu cử ở trạng thái DRAFT', async () => {
    const cand = await service.addCandidate('el-1', {
      contestId: 'ct-1',
      studentId: 'stu-1',
      fullName: 'Nguyễn Hoàng Nam',
      unitName: 'Chi đoàn AT18A',
      displayOrder: 1,
    });

    expect(cand.fullName).toBe('Nguyễn Hoàng Nam');
  });

  it('chặn sinh viên đang giữ vai trò COMMITTEE/SUPERVISOR làm ứng viên (SoD-02)', async () => {
    await expect(
      service.addCandidate('el-1', {
        contestId: 'ct-1',
        studentId: 'stu-2',
        fullName: 'Cán bộ BTC',
        displayOrder: 1,
      }),
    ).rejects.toThrow(ConflictError);
  });

  it('chặn thêm hoặc xóa ứng viên khi cuộc bầu cử đã LOCKED', async () => {
    const cand = await service.addCandidate('el-1', {
      contestId: 'ct-1',
      studentId: 'stu-1',
      fullName: 'Nguyễn Hoàng Nam',
      displayOrder: 1,
    });

    repo.electionStates['el-1'] = 'LOCKED';

    await expect(
      service.addCandidate('el-1', {
        contestId: 'ct-1',
        fullName: 'Ứng viên mới',
        displayOrder: 2,
      }),
    ).rejects.toThrow(ConflictError);

    await expect(service.removeCandidate('el-1', cand.id)).rejects.toThrow(
      ConflictError,
    );
  });

  it('từ chối nếu contestId không thuộc electionId (chống IDOR)', async () => {
    await expect(
      service.addCandidate('el-1', {
        contestId: 'ct-other-election',
        fullName: 'Ứng viên lạ',
        displayOrder: 1,
      }),
    ).rejects.toThrow(NotFoundError);
  });
});
