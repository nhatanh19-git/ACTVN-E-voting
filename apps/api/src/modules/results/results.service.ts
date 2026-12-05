import { ConflictError, NotFoundError } from '../../core/errors.js';
import type {
  ElectionResultRecord,
  ResultsRepository,
} from './results.repository.js';
import type { RecordPreliminaryResultInput } from './results.validation.js';

export class ResultsService {
  constructor(private readonly repo: ResultsRepository) {}

  async recordPreliminary(
    electionId: string,
    input: RecordPreliminaryResultInput,
  ): Promise<ElectionResultRecord> {
    const state = await this.repo.getElectionState(electionId);
    if (!state) {
      throw new NotFoundError('Không tìm thấy cuộc bầu cử.');
    }
    if (state !== 'CLOSED' && state !== 'TALLYING') {
      throw new ConflictError(
        'Chỉ được ghi kết quả kiểm đếm khi cuộc bầu cử đã đóng hoặc đang kiểm đếm.',
      );
    }

    // Quy tắc đối soát R1: Số phiếu nhận <= số credential đã cấp
    if (input.totalBallotsCast > input.totalCredentialsIssued) {
      throw new ConflictError(
        'Vi phạm đối soát R1: Tổng số phiếu nhận lớn hơn số credential đã cấp.',
      );
    }

    return this.repo.savePreliminaryResult({
      electionId,
      ...input,
    });
  }

  async getPreliminary(electionId: string): Promise<ElectionResultRecord> {
    const res = await this.repo.findPreliminaryByElection(electionId);
    if (!res) {
      throw new NotFoundError('Chưa có kết quả sơ bộ cho cuộc bầu cử này.');
    }
    return res;
  }

  async getPublished(electionId: string): Promise<ElectionResultRecord> {
    const res = await this.repo.findPublishedByElection(electionId);
    if (!res) {
      throw new NotFoundError('Kết quả cuộc bầu cử này chưa được công bố.');
    }
    return res;
  }

  async publishResult(
    electionId: string,
    electionResultId: string,
  ): Promise<ElectionResultRecord> {
    const result = await this.repo.findById(electionResultId);
    if (!result || result.electionId !== electionId) {
      throw new NotFoundError('Không tìm thấy bản ghi kết quả.');
    }
    if (result.status !== 'PRELIMINARY') {
      throw new ConflictError('Chỉ có thể công bố kết quả đang ở trạng thái sơ bộ.');
    }
    if (result.totalBallotsCast > result.totalCredentialsIssued) {
      throw new ConflictError(
        'Vi phạm đối soát R1: Không thể công bố khi số phiếu vượt quá credential đã cấp.',
      );
    }

    return this.repo.publishResultTx(electionId, electionResultId);
  }
}
