import { apiFetch } from '../lib/apiClient';
import type {
  CreateElectionInput,
  ElectionDetail,
  UpdateElectionConfigInput,
} from '../types/election';

export const electionService = {
  async listElections(): Promise<ElectionDetail[]> {
    const res = await apiFetch<{ data: ElectionDetail[] }>('/api/v1/elections');
    return res.data;
  },

  async createElection(input: CreateElectionInput): Promise<ElectionDetail> {
    const res = await apiFetch<{ data: ElectionDetail }>('/api/v1/elections', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    return res.data;
  },

  async updateConfig(input: UpdateElectionConfigInput): Promise<ElectionDetail> {
    const res = await apiFetch<{ data: ElectionDetail }>(
      `/api/v1/elections/${input.id}/config`,
      {
        method: 'PUT',
        body: JSON.stringify({
          title: input.title,
          openAt: input.openAt,
          closeAt: input.closeAt,
          disclosureLevel: input.disclosureLevel,
          minGroupSizeK: input.minGroupSizeK,
          version: input.version,
        }),
      },
    );
    return res.data;
  },

  async requestLockConfig(electionId: string): Promise<ElectionDetail> {
    await apiFetch(`/api/v1/elections/${electionId}/approvals`, {
      method: 'POST',
      body: JSON.stringify({ approvalType: 'LOCK_CONFIG' }),
    });
    const res = await apiFetch<{ data: ElectionDetail }>(
      `/api/v1/elections/${electionId}`,
    );
    return res.data;
  },

  async transitionState(
    electionId: string,
    targetState: 'OPEN' | 'CLOSED',
  ): Promise<ElectionDetail> {
    const endpoint = targetState === 'OPEN' ? 'open' : 'close';
    const res = await apiFetch<{ data: ElectionDetail }>(
      `/api/v1/elections/${electionId}/${endpoint}`,
      { method: 'POST' },
    );
    return res.data;
  },
};
