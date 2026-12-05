import { beforeEach, describe, expect, it } from 'vitest';
import { ConflictError, UnauthorizedError } from '../../core/errors.js';
import type {
  BallotReceiptRecord,
  ElectionVotingInfo,
  VotingRepository,
} from './voting.repository.js';
import {
  coarsenTo15MinBucket,
  VotingService,
  type BlindSigner,
} from './voting.service.js';

class InMemoryVotingRepository implements VotingRepository {
  election: ElectionVotingInfo = {
    id: 'el-1',
    state: 'OPEN',
    openAt: new Date('2026-12-01T08:00:00Z'),
    closeAt: new Date('2026-12-05T20:00:00Z'),
    blindSignPublicKey: 'pub-key-1234567890',
  };
  eligibleUsers = new Set(['u-1', 'u-2']);
  issuedUsers = new Set<string>();
  spentTokens = new Set<string>();
  ballots: BallotReceiptRecord[] = [];

  async getElectionVotingInfo(
    electionId: string,
  ): Promise<ElectionVotingInfo | null> {
    return electionId === this.election.id ? this.election : null;
  }

  async issueCredentialTx(params: {
    electionId: string;
    userId: string;
    issuedBucket: Date;
  }): Promise<{ eligibleVoterId: string }> {
    if (!this.eligibleUsers.has(params.userId)) {
      throw new ConflictError('Không đủ điều kiện cử tri.');
    }
    if (this.issuedUsers.has(params.userId)) {
      throw new ConflictError('Đã cấp credential trước đó.');
    }
    this.issuedUsers.add(params.userId);
    return { eligibleVoterId: `ev-${params.userId}` };
  }

  async findReceiptByCiphertextHash(
    ciphertextHash: string,
  ): Promise<BallotReceiptRecord | null> {
    return (
      this.ballots.find((b) => b.ciphertextHash === ciphertextHash) ?? null
    );
  }

  async castBallotTx(params: {
    electionId: string;
    tokenHash: string;
    ciphertext: Buffer;
    ciphertextHash: string;
    bucket: Date;
  }): Promise<BallotReceiptRecord> {
    if (this.spentTokens.has(params.tokenHash)) {
      throw new ConflictError('Credential đã được sử dụng.');
    }
    this.spentTokens.add(params.tokenHash);
    const receipt: BallotReceiptRecord = {
      electionId: params.electionId,
      ciphertextHash: params.ciphertextHash,
      receivedBucket: params.bucket,
    };
    this.ballots.push(receipt);
    return receipt;
  }
}

const mockSigner: BlindSigner = {
  async signBlinded(m) {
    return `sig_${m}`;
  },
  async verifyUnblinded(_token, sig) {
    return sig.startsWith('valid_');
  },
};

describe('VotingService (Tách định danh & Chống bỏ phiếu 2 lần)', () => {
  let repo: InMemoryVotingRepository;
  let service: VotingService;
  const now = new Date('2026-12-01T10:07:42.123Z');

  beforeEach(() => {
    repo = new InMemoryVotingRepository();
    service = new VotingService(repo, mockSigner);
  });

  it('làm tròn mốc thời gian về khoảng 15 phút (giảm tương quan metadata)', () => {
    const bucket = coarsenTo15MinBucket(now);
    expect(bucket.toISOString()).toBe('2026-12-01T10:00:00.000Z');
  });

  it('chặn một cử tri xin credential nhiều hơn 1 lần', async () => {
    const res = await service.issueCredential(
      'el-1',
      'u-1',
      { blindedMessage: 'blinded_msg_1234567890' },
      now,
    );
    expect(res.blindSignature).toBe('sig_blinded_msg_1234567890');

    await expect(
      service.issueCredential(
        'el-1',
        'u-1',
        { blindedMessage: 'blinded_msg_9999999999' },
        now,
      ),
    ).rejects.toThrow(ConflictError);
  });

  it('chặn dùng lại credential để bỏ phiếu 2 lần với lá phiếu khác', async () => {
    const cipher1 = Buffer.from('encrypted-ballot-1-padded').toString('base64');
    const cipher2 = Buffer.from('encrypted-ballot-2-padded').toString('base64');

    await service.castBallot(
      {
        electionId: 'el-1',
        token: 'anon_token_1234567890',
        signature: 'valid_signature_123456',
        ciphertextBase64: cipher1,
      },
      now,
    );

    await expect(
      service.castBallot(
        {
          electionId: 'el-1',
          token: 'anon_token_1234567890',
          signature: 'valid_signature_123456',
          ciphertextBase64: cipher2,
        },
        now,
      ),
    ).rejects.toThrow(ConflictError);
  });

  it('hỗ trợ gửi lại an toàn (idempotent) khi cùng ciphertextHash', async () => {
    const cipher = Buffer.from('encrypted-ballot-same-padded').toString(
      'base64',
    );

    const r1 = await service.castBallot(
      {
        electionId: 'el-1',
        token: 'anon_token_1234567890',
        signature: 'valid_signature_123456',
        ciphertextBase64: cipher,
      },
      now,
    );

    const r2 = await service.castBallot(
      {
        electionId: 'el-1',
        token: 'anon_token_1234567890',
        signature: 'valid_signature_123456',
        ciphertextBase64: cipher,
      },
      now,
    );

    expect(r2.ciphertextHash).toBe(r1.ciphertextHash);
    expect(repo.ballots).toHaveLength(1);
  });

  it('từ chối chữ ký credential không hợp lệ', async () => {
    await expect(
      service.castBallot(
        {
          electionId: 'el-1',
          token: 'anon_token_1234567890',
          signature: 'forged_signature_12345',
          ciphertextBase64: Buffer.from('cipher-payload-1234').toString('base64'),
        },
        now,
      ),
    ).rejects.toThrow(UnauthorizedError);
  });

  it('chặn nộp phiếu khi cuộc bầu cử đã đóng', async () => {
    repo.election.state = 'CLOSED';
    await expect(
      service.castBallot(
        {
          electionId: 'el-1',
          token: 'anon_token_1234567890',
          signature: 'valid_signature_123456',
          ciphertextBase64: Buffer.from('cipher-payload-1234').toString('base64'),
        },
        now,
      ),
    ).rejects.toThrow(ConflictError);
  });
});
