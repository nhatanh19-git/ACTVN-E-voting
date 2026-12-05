import { apiFetch } from '../lib/apiClient';
import type {
  CandidateItem,
  CreateCandidateInput,
  UnitVoterSummary,
  VoterEntry,
  VoterImportRow,
} from '../types/candidateVoter';

function parseCsv(contents: string): string[][] {
  const source = contents.replace(/^\uFEFF/, '').trimEnd();
  const records: string[][] = [];
  const valuePattern = /(?:"((?:[^"]|"")*)"|([^",\r\n]*))(,|\r\n|\r|\n|$)/y;
  let row: string[] = [];
  let offset = 0;
  while (offset <= source.length) {
    valuePattern.lastIndex = offset;
    const match = valuePattern.exec(source);
    if (!match) throw new Error('Tệp CSV có dấu nháy hoặc dấu phân cách không hợp lệ.');
    row.push((match[1]?.replace(/""/g, '"') ?? match[2]).trim());
    offset = valuePattern.lastIndex;
    if (match[3] === ',') continue;
    if (row.some(Boolean)) records.push(row);
    row = [];
    if (!match[3]) break;
  }
  return records;
}

export const candidateVoterService = {
  async listCandidates(electionId: string): Promise<CandidateItem[]> {
    const res = await apiFetch<{ data: CandidateItem[] }>(
      `/api/v1/elections/${electionId}/candidates`,
    );
    return res.data;
  },

  async addCandidate(input: CreateCandidateInput): Promise<CandidateItem> {
    const res = await apiFetch<{ data: CandidateItem }>(
      `/api/v1/elections/${input.electionId}/candidates`,
      {
        method: 'POST',
        body: JSON.stringify({
          contestId: input.contestId,
          studentCode: input.studentCode.trim() || undefined,
          fullName: input.fullName,
          unitName: input.unitName,
          bioSummary: input.bioSummary,
        }),
      },
    );
    return res.data;
  },

  async removeCandidate(
    candidateId: string,
    electionId?: string,
  ): Promise<void> {
    if (!electionId) {
      throw new Error('Thiếu electionId để xóa ứng viên.');
    }
    await apiFetch<void>(
      `/api/v1/elections/${electionId}/candidates/${candidateId}`,
      { method: 'DELETE' },
    );
  },

  async listVoters(electionId: string, search: string): Promise<VoterEntry[]> {
    const res = await apiFetch<{ data: VoterEntry[] }>(
      `/api/v1/elections/${electionId}/voters?limit=200&search=${encodeURIComponent(search.trim())}`,
    );
    return res.data;
  },

  async getUnitSummary(electionId: string): Promise<UnitVoterSummary[]> {
    const res = await apiFetch<{
      data: {
        unitSnapshot: string;
        eligibleCount: number;
        credentialsIssued: number;
      }[];
    }>(`/api/v1/elections/${electionId}/voters/summary`);

    return res.data.map((u) => ({
      unitName: u.unitSnapshot,
      eligibleCount: u.eligibleCount,
      credentialsIssued: u.credentialsIssued,
    }));
  },

  async previewImport(file: File): Promise<VoterImportRow[]> {
    if (file.size > 5 * 1024 * 1024) throw new Error('Tệp nhập tối đa 5 MiB.');
    let records: string[][];
    if (/\.xlsx$/i.test(file.name)) {
      try {
        const { readSheet } = await import('read-excel-file/browser');
        const values = await readSheet(file, 1);
        records = values.map((row) => row.map((cell) => String(cell ?? '').trim()));
      } catch {
        throw new Error('Không đọc được trang tính đầu tiên của tệp .xlsx.');
      }
    } else if (/\.csv$/i.test(file.name)) {
      records = parseCsv(await file.text());
    } else {
      throw new Error('Chọn tệp .csv UTF-8 hoặc .xlsx.');
    }
    const headers = records.shift();
    if (headers?.join(',').toLowerCase() !== 'ma_sv,ho_ten,lop_don_vi') {
      throw new Error('Dòng đầu phải là ma_sv,ho_ten,lop_don_vi.');
    }
    if (!records.length || records.length > 5000) throw new Error('Tệp cần có từ 1 đến 5.000 cử tri.');
    const seen = new Set<string>();
    return records.map((fields, index) => {
      const [code = '', fullName = '', unitName = ''] = fields;
      const studentCode = code.toUpperCase();
      const errorMessage = fields.length !== 3 || studentCode.length < 4 || studentCode.length > 32
        || unitName.length < 2 || unitName.length > 128 || !fullName
        ? 'Thiếu thông tin hoặc độ dài không hợp lệ'
        : seen.has(studentCode) ? 'Trùng mã sinh viên trong tệp' : undefined;
      if (!errorMessage) seen.add(studentCode);
      return { rowNumber: index + 2, studentCode, fullName, unitName, status: errorMessage ? 'ERROR' : 'VALID', errorMessage };
    });
  },

  async confirmImport(
    electionId: string,
    rows: VoterImportRow[],
  ) {
    const validEntries = rows
      .filter((r) => r.status === 'VALID')
      .map((r) => ({
        studentCode: r.studentCode,
        unitSnapshot: r.unitName,
      }));

    const res = await apiFetch<{ data: { insertedCount: number; errors: { studentCode: string; reason: string }[] } }>(
      `/api/v1/elections/${electionId}/voters/imports`,
      {
        method: 'POST',
        body: JSON.stringify({ entries: validEntries }),
      },
    );
    return res.data;
  },
};
