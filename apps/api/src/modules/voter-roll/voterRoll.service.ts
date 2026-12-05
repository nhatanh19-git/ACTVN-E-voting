import { ConflictError, NotFoundError } from '../../core/errors.js';
import type {
  UnitSummaryRecord,
  VoterRollRepository,
} from './voterRoll.repository.js';
import type {
  ImportVotersInput,
  ListVotersQuery,
} from './voterRoll.validation.js';

export interface MaskedVoterDTO {
  id: string;
  studentCode: string;
  maskedName: string;
  unitSnapshot: string;
  isEligible: boolean;
  credentialIssued: boolean;
}

export interface ImportVotersReport {
  insertedCount: number;
  skippedCount: number;
  errors: { rowNumber: number; studentCode: string; reason: string }[];
}

function maskVietnameseName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/);
  if (parts.length <= 1) return '***';
  return parts
    .map((p, idx) => (idx === 0 ? p : `${p[0]}***`))
    .join(' ');
}

export class VoterRollService {
  constructor(private readonly repo: VoterRollRepository) {}

  async importVoters(
    electionId: string,
    input: ImportVotersInput,
  ): Promise<ImportVotersReport> {
    const state = await this.repo.getElectionState(electionId);
    if (!state) {
      throw new NotFoundError('Không tìm thấy cuộc bầu cử.');
    }
    if (state !== 'DRAFT') {
      throw new ConflictError(
        'Không thể nhập hàng loạt danh sách cử tri sau khi đã khóa cấu hình.',
      );
    }

    const normalizedCodes = input.entries.map((e) =>
      e.studentCode.toUpperCase(),
    );
    const students = await this.repo.findStudentsByCodes(normalizedCodes);
    const codeToStudentId = new Map(
      students.map((s) => [s.studentCode, s.id]),
    );
    const existingIds = await this.repo.findExistingStudentIdsInElection(
      electionId,
    );

    const toInsert: { studentId: string; unitSnapshot: string }[] = [];
    const seenInBatch = new Set<string>();
    const errors: { rowNumber: number; studentCode: string; reason: string }[] =
      [];

    input.entries.forEach((entry, index) => {
      const rowNumber = index + 1;
      const code = entry.studentCode.toUpperCase();
      const studentId = codeToStudentId.get(code);

      if (!studentId) {
        errors.push({
          rowNumber,
          studentCode: code,
          reason: 'Không tìm thấy sinh viên đang hoạt động.',
        });
        return;
      }
      if (existingIds.has(studentId) || seenInBatch.has(studentId)) {
        errors.push({
          rowNumber,
          studentCode: code,
          reason: 'Sinh viên đã có trong danh sách cử tri.',
        });
        return;
      }

      seenInBatch.add(studentId);
      toInsert.push({ studentId, unitSnapshot: entry.unitSnapshot });
    });

    const insertedCount =
      toInsert.length > 0
        ? await this.repo.insertBatch(electionId, toInsert)
        : 0;

    return {
      insertedCount,
      skippedCount: errors.length,
      errors,
    };
  }

  async listVoters(
    electionId: string,
    query: ListVotersQuery,
  ): Promise<MaskedVoterDTO[]> {
    const rows = await this.repo.listByElection({
      electionId,
      ...query,
    });
    return rows.map((r) => ({
      id: r.id,
      studentCode: r.studentCode,
      maskedName: maskVietnameseName(r.fullName),
      unitSnapshot: r.unitSnapshot,
      isEligible: r.isEligible,
      credentialIssued: r.credentialIssued,
    }));
  }

  async getUnitSummary(electionId: string): Promise<UnitSummaryRecord[]> {
    return this.repo.getUnitSummary(electionId);
  }

  async checkMyEligibility(
    electionId: string,
    userId: string,
  ): Promise<{ isEligible: boolean; credentialIssued: boolean }> {
    const result = await this.repo.checkEligibilityByUserId(electionId, userId);
    if (!result) {
      return { isEligible: false, credentialIssued: false };
    }
    return result;
  }
}
