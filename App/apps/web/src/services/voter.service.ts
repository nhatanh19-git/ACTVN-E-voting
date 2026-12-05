import { apiFetch, castFetch } from '../lib/apiClient';
import type { ElectionDetail } from '../types/election';
import type {
  BallotDefinition,
  VoteReceipt,
  VoterElectionItem,
} from '../types/voter';

const RECEIPTS_STORAGE_KEY = 'actvn_evoting_receipts';

function loadStoredReceipts(userId: string): VoteReceipt[] {
  try {
    const raw = localStorage.getItem(`${RECEIPTS_STORAGE_KEY}:${userId}`);
    return raw ? (JSON.parse(raw) as VoteReceipt[]) : [];
  } catch {
    return [];
  }
}

function saveReceipt(userId: string, receipt: VoteReceipt): void {
  const existing = loadStoredReceipts(userId).filter(
    (r) => r.receiptHash !== receipt.receiptHash,
  );
  localStorage.setItem(
    `${RECEIPTS_STORAGE_KEY}:${userId}`,
    JSON.stringify([receipt, ...existing]),
  );
}

function generateRandomHex(bytes = 32): string {
  const arr = new Uint8Array(bytes);
  crypto.getRandomValues(arr);
  return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
}

export const voterService = {
  async listMyElections(): Promise<VoterElectionItem[]> {
    const res = await apiFetch<{ data: ElectionDetail[] }>('/api/v1/elections');

    const items = await Promise.all(
      res.data.map(async (el) => {
        let isEligible = false;
        let credentialIssued = false;
        try {
          const elig = await apiFetch<{
            data: { isEligible: boolean; credentialIssued: boolean };
          }>(`/api/v1/elections/${el.id}/voters/me`);
          isEligible = elig.data.isEligible;
          credentialIssued = elig.data.credentialIssued;
        } catch {
          // Không có quyền hoặc chưa gắn hồ sơ sinh viên
        }

        return {
          id: el.id,
          code: el.code,
          title: el.title,
          state: el.state,
          openAt: new Date(el.openAt).toLocaleString('vi-VN'),
          closeAt: new Date(el.closeAt).toLocaleString('vi-VN'),
          isEligible,
          credentialIssued,
          isWithinVotingWindow: Date.now() >= Date.parse(el.openAt) && Date.now() < Date.parse(el.closeAt),
        };
      }),
    );

    return items.filter((e) => e.isEligible);
  },

  async getBallotDefinition(electionId: string): Promise<BallotDefinition> {
    const [elRes, candRes] = await Promise.all([
      apiFetch<{ data: ElectionDetail }>(`/api/v1/elections/${electionId}`),
      apiFetch<{
        data: {
          id: string;
          contestId: string;
          fullName: string;
          unitName: string | null;
          bioSummary: string | null;
        }[];
      }>(`/api/v1/elections/${electionId}/candidates`),
    ]);

    return {
      electionId: elRes.data.id,
      electionCode: elRes.data.code,
      electionTitle: elRes.data.title,
      contests: elRes.data.contests.map((ct) => ({
        id: ct.id,
        title: ct.title,
        seats: ct.seats,
        minSelections: ct.minSelections,
        maxSelections: ct.maxSelections,
        candidates: candRes.data
          .filter((c) => c.contestId === ct.id)
          .map((c) => ({
            id: c.id,
            fullName: c.fullName,
            unitName: c.unitName ?? '',
            bioSummary: c.bioSummary ?? '',
          })),
      })),
    };
  },

  async castBallot(
    userId: string,
    electionId: string,
    selectionsByContest: Record<string, string[]>,
    onProgress?: (stepText: string) => void,
  ): Promise<VoteReceipt> {
    const storedReceipt = loadStoredReceipts(userId).find((item) => item.electionId === electionId);
    if (storedReceipt) return storedReceipt;
    const elRes = await apiFetch<{ data: ElectionDetail }>(`/api/v1/elections/${electionId}`);
    const pendingKey = `actvn_pending:${userId}:${electionId}`;
    const previous = sessionStorage.getItem(pendingKey);
    const pending: { token: string; ciphertextBase64: string; signature?: string } = previous ? JSON.parse(previous) : {
      token: generateRandomHex(24),
      ciphertextBase64: btoa(JSON.stringify({ electionId, selectionsByContest, nonce: generateRandomHex(16) })),
    };
    sessionStorage.setItem(pendingKey, JSON.stringify(pending));
    onProgress?.('Đang lấy chứng thực bỏ phiếu…');
    if (!pending.signature) {
      const credential = await apiFetch<{ data: { blindSignature: string } }>(
        `/api/v1/elections/${electionId}/credentials`,
        { method: 'POST', body: JSON.stringify({ blindedMessage: pending.token }) },
      );
      pending.signature = credential.data.blindSignature;
      sessionStorage.setItem(pendingKey, JSON.stringify(pending));
    }
    onProgress?.('Đang gửi lá phiếu…');
    const castRes = await castFetch<{
      data: {
        electionId: string;
        ciphertextHash: string;
        receivedBucket: string;
      };
    }>('/cast/v1/ballots', {
      method: 'POST',
      body: JSON.stringify({
        electionId,
        ...pending,
      }),
    });

    const receipt: VoteReceipt = {
      electionId,
      electionCode: elRes.data.code,
      electionTitle: elRes.data.title,
      receiptHash: castRes.data.ciphertextHash,
      receivedBucket: new Date(castRes.data.receivedBucket).toLocaleString(
        'vi-VN',
      ),
      systemSignature: pending.signature.slice(0, 24),
    };

    saveReceipt(userId, receipt);
    sessionStorage.removeItem(pendingKey);
    return receipt;
  },

  async listReceipts(userId: string): Promise<VoteReceipt[]> {
    return loadStoredReceipts(userId);
  },
};
