import { apiFetch } from '../lib/apiClient';
import type {
  ApprovalRequestItem,
  AuditLogEntry,
  ElectionResultsData,
  TallyReconciliation,
} from '../types/governance';

import { electionService } from './election.service';

export const approvalLabels = {
  LOCK_CONFIG: 'Khóa cấu hình',
  TALLY_START: 'Kiểm đếm phiếu',
  PUBLISH: 'Công bố kết quả',
  EXTEND: 'Gia hạn',
};

export const governanceService = {
  async listApprovals(): Promise<ApprovalRequestItem[]> {
    const elections = await electionService.listElections();
    const groups = await Promise.all(elections.map(async (election) => {
      const { data } = await apiFetch<{ data: (ApprovalRequestItem & { requester: { username: string } })[] }>(
        `/api/v1/elections/${election.id}/approvals`,
      );
      return data.map((item) => ({
        ...item, electionId: election.id, electionCode: election.code, electionTitle: election.title,
        requestedByName: item.requester.username,
        requestedAt: new Date(item.requestedAt).toLocaleString('vi-VN'),
      }));
    }));
    return groups.flat();
  },

  async decideApproval(electionId: string, approvalId: string, decision: 'APPROVED' | 'REJECTED', reason: string) {
    await apiFetch(`/api/v1/elections/${electionId}/approvals/${approvalId}/decision`, {
      method: 'POST', body: JSON.stringify({ decision, reason }),
    });
  },

  async getTallyReconciliation(electionId: string): Promise<TallyReconciliation> {
    const { data } = await apiFetch<{ data: TallyReconciliation }>(
      `/api/v1/elections/${electionId}/reconciliation`,
    );
    return data;
  },

  async requestWorkflowApproval(electionId: string, approvalType: 'TALLY_START' | 'PUBLISH') {
    await apiFetch(`/api/v1/elections/${electionId}/approvals`, {
      method: 'POST', body: JSON.stringify({ approvalType }),
    });
  },

  async getElectionResults(electionId: string, preliminary: boolean): Promise<ElectionResultsData> {
    const [elections, response] = await Promise.all([
      electionService.listElections(),
      apiFetch<{ data: {
        totalCredentialsIssued: number;
        totalBallotsCast: number;
        resultHash: string;
        candidateResults: {
          id: string;
          contestId: string;
          candidate: { fullName: string; unitName: string | null } | null;
          selectionKind: string;
          voteCount: number;
          outcome: 'ELECTED' | 'NOT_ELECTED' | 'NEEDS_DECISION';
        }[];
      } }>(`/api/v1/elections/${electionId}/results${preliminary ? '/preliminary' : ''}`),
    ]);
    const election = elections.find((item) => item.id === electionId);
    if (!election) throw new Error('Không tìm thấy cuộc bầu cử.');
    const result = response.data;
    return {
      electionId, electionCode: election.code, electionTitle: election.title,
      turnoutText: `${result.totalBallotsCast} phiếu / ${result.totalCredentialsIssued} chứng thực đã cấp`,
      resultHash: result.resultHash,
      contests: election.contests.map((contest) => {
        const rows = result.candidateResults.filter((row) => row.contestId === contest.id);
        const undervotes = rows.find((row) => row.selectionKind === 'UNDERVOTE')?.voteCount ?? 0;
        const overvotes = rows.find((row) => row.selectionKind === 'OVERVOTE')?.voteCount ?? 0;
        const validBallots = Math.max(0, result.totalBallotsCast - undervotes - overvotes);
        return {
          contestId: contest.id, contestTitle: contest.title, validBallots, undervotes, overvotes,
          candidates: rows.filter((row) => row.selectionKind === 'CANDIDATE' && row.candidate)
            .sort((a, b) => b.voteCount - a.voteCount || a.candidate!.fullName.localeCompare(b.candidate!.fullName, 'vi'))
            .map((row) => ({
              id: row.id, fullName: row.candidate!.fullName, unitName: row.candidate!.unitName ?? '',
              voteCount: row.voteCount, outcome: row.outcome,
              percentage: validBallots ? Number((100 * row.voteCount / validBallots).toFixed(1)) : 0,
            })),
        };
      }),
    };
  },

  async listAuditLogs(
    eventType: string,
    electionId?: string,
  ): Promise<AuditLogEntry[]> {
    const query = new URLSearchParams();
    if (eventType) query.set('eventType', eventType);
    const base = electionId
      ? `/api/v1/elections/${electionId}/audit-events`
      : '/api/v1/audit-events';
    const path = query.toString() ? `${base}?${query.toString()}` : base;

    const res = await apiFetch<{
      data: {
        seq: string;
        electionId: string | null;
        eventType: string;
        actorUserId: string | null;
        targetType: string | null;
        prevHash: string;
        recordHash: string;
        createdAt: string;
      }[];
    }>(path);

    return res.data.map((r) => ({
      seq: Number(r.seq),
      electionCode: r.electionId ? r.electionId.slice(0, 8) : 'SYSTEM',
      eventType: r.eventType,
      actorLabel: r.actorUserId ?? 'Hệ thống',
      targetLabel: r.targetType ?? '—',
      prevHash: r.prevHash,
      recordHash: r.recordHash,
      createdAt: new Date(r.createdAt).toLocaleString('vi-VN'),
    }));
  },

  async verifyAuditChain(electionId?: string): Promise<{ valid: boolean; checkedRecords: number }> {
    const res = await apiFetch<{
      data: { valid: boolean; checkedCount: number };
    }>(electionId ? `/api/v1/elections/${electionId}/audit-events/verify` : '/api/v1/audit-events/verify', { method: 'POST' });
    return {
      valid: res.data.valid,
      checkedRecords: res.data.checkedCount,
    };
  },
};
