import { sha256Hex } from '../../core/crypto.js';
import {
  ConflictError,
  NotFoundError,
  UnauthorizedError,
} from '../../core/errors.js';
import type {
  BallotReceiptRecord,
  VotingRepository,
} from './voting.repository.js';
import type { CastBallotInput, IssueCredentialInput } from './voting.validation.js';

export interface BlindSigner {
  signBlinded(blindedMessage: string, electionId: string): Promise<string>;
  verifyUnblinded(
    token: string,
    signature: string,
    publicKey: string,
    electionId: string,
  ): Promise<boolean>;
}

const FIFTEEN_MIN_MS = 15 * 60 * 1000;

/**
 * Làm tròn mốc thời gian về khoảng 15 phút để giảm nguy cơ tương quan thời gian
 * giữa thời điểm cấp credential và thời điểm nộp phiếu.
 */
export function coarsenTo15MinBucket(date: Date): Date {
  const truncated = Math.floor(date.getTime() / FIFTEEN_MIN_MS) * FIFTEEN_MIN_MS;
  return new Date(truncated);
}

export class VotingService {
  constructor(
    private readonly repo: VotingRepository,
    private readonly blindSigner: BlindSigner,
    private readonly bucketTime = async (date: Date) => coarsenTo15MinBucket(date),
  ) {}

  private async assertElectionOpen(electionId: string, now: Date) {
    const info = await this.repo.getElectionVotingInfo(electionId);
    if (!info) {
      throw new NotFoundError('Không tìm thấy cuộc bầu cử.');
    }
    if (info.state !== 'OPEN' || now < info.openAt || now > info.closeAt) {
      throw new ConflictError('Cuộc bầu cử hiện không trong thời gian mở bỏ phiếu.');
    }
    return info;
  }

  /**
   * Kênh 1 (Có danh tính): Cấp chữ ký mù đúng 1 lần trong Transaction SERIALIZABLE.
   * Không lưu token rõ hay blindedMessage vào database hoặc log.
   */
  async issueCredential(
    electionId: string,
    userId: string,
    input: IssueCredentialInput,
    now: Date = new Date(),
  ): Promise<{ blindSignature: string; issuedBucket: Date }> {
    await this.assertElectionOpen(electionId, now);
    const issuedBucket = await this.bucketTime(now);

    const blindSignature = await this.blindSigner.signBlinded(input.blindedMessage, electionId);
    await this.repo.issueCredentialTx({
      electionId,
      userId,
      issuedBucket,
      requestHash: sha256Hex(JSON.stringify(['credential-retry', input.blindedMessage])),
    });

    return { blindSignature, issuedBucket };
  }

  /**
   * Kênh 2 (Ẩn danh hoàn toàn - Cast Gateway):
   * Không có userId/session. Chống bỏ phiếu 2 lần bằng spent_tokens.token_hash (PK)
   * và hỗ trợ gửi lại an toàn (idempotent) theo ciphertextHash.
   */
  async castBallot(
    input: CastBallotInput,
    now: Date = new Date(),
  ): Promise<BallotReceiptRecord> {
    const ciphertextBuf = Buffer.from(input.ciphertextBase64, 'base64');
    const ciphertextHash = sha256Hex(ciphertextBuf.toString('base64'));

    // Idempotent retry: nếu mạng lag gửi lại đúng cùng phiếu mã hóa -> trả biên nhận cũ
    const existingReceipt =
      await this.repo.findReceiptByCiphertextHash(ciphertextHash);
    if (existingReceipt?.electionId === input.electionId) {
      return existingReceipt;
    }

    const info = await this.assertElectionOpen(input.electionId, now);
    if (!info.blindSignPublicKey) {
      throw new ConflictError('Cuộc bầu cử chưa cấu hình khóa kiểm tra credential.');
    }

    const validSig = await this.blindSigner.verifyUnblinded(
      input.token,
      input.signature,
      info.blindSignPublicKey,
      input.electionId,
    );
    if (!validSig) {
      throw new UnauthorizedError('Chứng thực bỏ phiếu (credential) không hợp lệ.');
    }

    const tokenHash = sha256Hex(input.token);
    const bucket = await this.bucketTime(now);

    return this.repo.castBallotTx({
      electionId: input.electionId,
      tokenHash,
      ciphertext: ciphertextBuf,
      ciphertextHash,
      bucket,
    });
  }

  async verifyReceipt(ciphertextHash: string): Promise<BallotReceiptRecord> {
    const receipt = await this.repo.findReceiptByCiphertextHash(ciphertextHash);
    if (!receipt) {
      throw new NotFoundError('Không tìm thấy biên nhận trong hòm phiếu.');
    }
    return receipt;
  }
}
