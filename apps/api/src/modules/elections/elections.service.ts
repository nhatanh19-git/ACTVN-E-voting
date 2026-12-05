import { sha256Hex } from '../../core/crypto.js';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from '../../core/errors.js';
import type {
  ApprovalRecord,
  ContestRecord,
  ElectionRecord,
  ElectionsRepository,
} from './elections.repository.js';
import type {
  CreateContestInput,
  CreateElectionInput,
  DecideApprovalInput,
  RequestApprovalInput,
  UpdateElectionConfigInput,
} from './elections.validation.js';

export class ElectionsService {
  constructor(private readonly repo: ElectionsRepository) {}

  async listForUser(userId: string): Promise<ElectionRecord[]> {
    return this.repo.listByUser(userId);
  }

  async getById(id: string): Promise<ElectionRecord> {
    const election = await this.repo.findById(id);
    if (!election) {
      throw new NotFoundError('Không tìm thấy cuộc bầu cử.');
    }
    return election;
  }

  async createElection(
    actorUserId: string,
    input: CreateElectionInput,
  ): Promise<ElectionRecord> {
    const code = input.code.toUpperCase();
    const existing = await this.repo.findByCode(code);
    if (existing) {
      throw new ConflictError(`Mã cuộc bầu cử "${code}" đã tồn tại.`);
    }

    return this.repo.create({
      code,
      title: input.title,
      electionType: input.electionType,
      openAt: input.openAt,
      closeAt: input.closeAt,
      disclosureLevel: input.disclosureLevel,
      minGroupSizeK: input.minGroupSizeK,
      createdBy: actorUserId,
    });
  }

  async updateConfig(
    electionId: string,
    input: UpdateElectionConfigInput,
  ): Promise<ElectionRecord> {
    const current = await this.getById(electionId);
    if (current.state !== 'DRAFT') {
      throw new ConflictError(
        'Chỉ được phép chỉnh sửa cấu hình khi cuộc bầu cử ở trạng thái DRAFT.',
      );
    }

    const updated = await this.repo.updateConfigWithVersion(
      electionId,
      input.version,
      {
        title: input.title,
        openAt: input.openAt,
        closeAt: input.closeAt,
        disclosureLevel: input.disclosureLevel,
        minGroupSizeK: input.minGroupSizeK,
        publicKey: input.publicKey,
        blindSignPublicKey: input.blindSignPublicKey,
      },
    );

    if (!updated) {
      throw new ConflictError(
        'Xung đột phiên bản dữ liệu (Optimistic Lock). Vui lòng tải lại.',
      );
    }
    return updated;
  }

  async addContest(
    electionId: string,
    input: CreateContestInput,
  ): Promise<ContestRecord> {
    const current = await this.getById(electionId);
    if (current.state !== 'DRAFT') {
      throw new ConflictError(
        'Không thể thêm hạng mục sau khi cuộc bầu cử đã khóa cấu hình.',
      );
    }
    return this.repo.createContest(electionId, input);
  }

  async requestApproval(
    electionId: string,
    actorUserId: string,
    input: RequestApprovalInput,
  ): Promise<ApprovalRecord> {
    const election = await this.getById(electionId);

    if (input.approvalType === 'LOCK_CONFIG') {
      if (election.state !== 'DRAFT') {
        throw new ConflictError('Chỉ có thể đề nghị khóa khi ở trạng thái DRAFT.');
      }
      if (!election.publicKey || !election.blindSignPublicKey) {
        throw new ValidationError(
          'Phải cấu hình khóa công khai (publicKey và blindSignPublicKey) trước khi khóa.',
        );
      }
      if (!election.contests || election.contests.length === 0) {
        throw new ValidationError(
          'Cuộc bầu cử phải có ít nhất 1 hạng mục (Contest) trước khi khóa.',
        );
      }
    }

    const payloadHash = sha256Hex(
      JSON.stringify({
        id: election.id,
        code: election.code,
        openAt: election.openAt.toISOString(),
        closeAt: election.closeAt.toISOString(),
        publicKey: election.publicKey,
        blindSignPublicKey: election.blindSignPublicKey,
        contests: election.contests ?? [],
      }),
    );

    return this.repo.createApproval({
      electionId,
      approvalType: input.approvalType,
      requestedBy: actorUserId,
      payloadHash,
      reason: input.reason,
    });
  }

  async decideApproval(
    approvalId: string,
    deciderUserId: string,
    input: DecideApprovalInput,
  ): Promise<ApprovalRecord> {
    const approval = await this.repo.findApprovalById(approvalId);
    if (!approval) {
      throw new NotFoundError('Không tìm thấy yêu cầu phê duyệt.');
    }
    if (approval.status !== 'PENDING') {
      throw new ConflictError('Yêu cầu phê duyệt này đã được xử lý.');
    }
    // SoD-04: Người đề nghị và người phê duyệt phải khác nhau
    if (approval.requestedBy === deciderUserId) {
      throw new ForbiddenError(
        'Người đề nghị không được tự phê duyệt yêu cầu của chính mình (SoD-04).',
      );
    }

    const decided = await this.repo.decideApproval(approvalId, {
      status: input.decision,
      decidedBy: deciderUserId,
      reason: input.reason,
    });

    if (
      input.decision === 'APPROVED' &&
      approval.approvalType === 'LOCK_CONFIG'
    ) {
      await this.repo.updateState(
        approval.electionId,
        'LOCKED',
        approval.payloadHash,
      );
    }

    return decided;
  }

  async openElection(electionId: string, actorUserId?: string): Promise<ElectionRecord> {
    const election = await this.getById(electionId);
    if (election.state !== 'LOCKED') {
      throw new ConflictError(
        'Chỉ có thể mở bỏ phiếu khi cuộc bầu cử đang ở trạng thái LOCKED.',
      );
    }
    if (election.closeAt <= new Date()) {
      throw new ConflictError('Giờ đóng phiếu đã qua. Vui lòng kiểm tra lịch trước khi mở.');
    }
    return this.repo.updateState(electionId, 'OPEN', undefined, actorUserId);
  }

  async closeElection(electionId: string, actorUserId?: string): Promise<ElectionRecord> {
    const election = await this.getById(electionId);
    if (election.state !== 'OPEN') {
      throw new ConflictError(
        'Chỉ có thể đóng bỏ phiếu khi cuộc bầu cử đang ở trạng thái OPEN.',
      );
    }
    return this.repo.updateState(electionId, 'CLOSED', undefined, actorUserId);
  }
}
