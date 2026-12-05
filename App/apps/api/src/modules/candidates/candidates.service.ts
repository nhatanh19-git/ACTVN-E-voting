import { ConflictError, NotFoundError } from '../../core/errors.js';
import type {
  CandidateRecord,
  CandidatesRepository,
} from './candidates.repository.js';
import type {
  CreateCandidateInput,
  UpdateCandidateInput,
} from './candidates.validation.js';

export class CandidatesService {
  constructor(private readonly repo: CandidatesRepository) {}

  private async assertDraftElection(electionId: string): Promise<void> {
    const state = await this.repo.getElectionState(electionId);
    if (!state) {
      throw new NotFoundError('Không tìm thấy cuộc bầu cử.');
    }
    if (state !== 'DRAFT') {
      throw new ConflictError(
        'Không thể chỉnh sửa ứng viên sau khi cuộc bầu cử đã khóa cấu hình.',
      );
    }
  }

  async listByElection(electionId: string): Promise<CandidateRecord[]> {
    return this.repo.listByElection(electionId);
  }

  async addCandidate(
    electionId: string,
    input: CreateCandidateInput,
  ): Promise<CandidateRecord> {
    await this.assertDraftElection(electionId);

    const validContest = await this.repo.contestBelongsToElection(
      input.contestId,
      electionId,
    );
    if (!validContest) {
      throw new NotFoundError(
        'Hạng mục (contest) không thuộc cuộc bầu cử này.',
      );
    }

    if (input.studentId) {
      const dup = await this.repo.findDuplicateInContest(
        input.contestId,
        input.studentId,
      );
      if (dup) {
        throw new ConflictError(
          'Sinh viên này đã có tên trong danh sách ứng viên của hạng mục.',
        );
      }

      // SoD-02: Ứng viên không được giữ vai trò COMMITTEE hoặc SUPERVISOR
      const userId = await this.repo.findStudentUserId(input.studentId);
      if (userId) {
        const hasConflictRole = await this.repo.hasOperationalRoleInElection(
          userId,
          electionId,
        );
        if (hasConflictRole) {
          throw new ConflictError(
            'Sinh viên đang giữ vai trò Ban tổ chức hoặc Giám sát không thể làm ứng viên (SoD-02).',
          );
        }
      }
    }

    const { studentCode: _studentCode, ...candidate } = input;
    return this.repo.create(candidate);
  }

  async updateCandidate(
    electionId: string,
    candidateId: string,
    input: UpdateCandidateInput,
  ): Promise<CandidateRecord> {
    await this.assertDraftElection(electionId);
    const cand = await this.repo.findById(candidateId);
    if (!cand) {
      throw new NotFoundError('Không tìm thấy ứng viên.');
    }
    const belongs = await this.repo.contestBelongsToElection(
      cand.contestId,
      electionId,
    );
    if (!belongs) {
      throw new NotFoundError('Ứng viên không thuộc cuộc bầu cử này.');
    }
    return this.repo.update(candidateId, input);
  }

  async removeCandidate(
    electionId: string,
    candidateId: string,
  ): Promise<void> {
    await this.assertDraftElection(electionId);
    const cand = await this.repo.findById(candidateId);
    if (!cand) {
      throw new NotFoundError('Không tìm thấy ứng viên.');
    }
    const belongs = await this.repo.contestBelongsToElection(
      cand.contestId,
      electionId,
    );
    if (!belongs) {
      throw new NotFoundError('Ứng viên không thuộc cuộc bầu cử này.');
    }
    await this.repo.delete(candidateId);
  }
}
