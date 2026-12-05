import { Router } from 'express';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { ValidationError } from '../../core/errors.js';
import { csrfProtection } from '../../core/csrf.js';
import { validateBody } from '../../core/validate.js';
import { readSystemSettings } from '../../core/systemSettings.js';
import { requireAuth } from '../auth/auth.routes.js';
import { VotingController } from './voting.controller.js';
import { PrismaVotingRepository } from './voting.repository.js';
import { VotingService, type BlindSigner } from './voting.service.js';
import {
  castBallotSchema,
  issueCredentialSchema,
} from './voting.validation.js';

function signToken(token: string, electionId: string) {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new ValidationError('Cần cấu hình SESSION_SECRET tối thiểu 32 ký tự.');
  }
  return createHmac('sha256', secret).update(JSON.stringify(['actvn-demo-vote', electionId, token])).digest('hex');
}

// Chứng thực HMAC dành cho demo, giới hạn trong từng cuộc bầu cử.
const devBlindSigner: BlindSigner = {
  async signBlinded(blindedMessage: string, electionId: string) {
    return signToken(blindedMessage, electionId);
  },
  async verifyUnblinded(token: string, signature: string, _publicKey: string, electionId: string) {
    return /^[a-f0-9]{64}$/.test(signature) && timingSafeEqual(
      Buffer.from(signature, 'hex'), Buffer.from(signToken(token, electionId), 'hex'),
    );
  },
};

const votingRepository = new PrismaVotingRepository();
export const votingService = new VotingService(votingRepository, devBlindSigner, async (date) => {
  const bucketMs = (await readSystemSettings()).timeBucketMinutes * 60_000;
  return new Date(Math.floor(date.getTime() / bucketMs) * bucketMs);
});
const votingController = new VotingController(votingService);

export const credentialRouter = Router({ mergeParams: true });
credentialRouter.post(
  '/',
  csrfProtection,
  requireAuth,
  validateBody(issueCredentialSchema),
  votingController.issueCredential,
);

// Cổng nộp phiếu ẩn danh: KHÔNG requireAuth, KHÔNG cookie session, KHÔNG CSRF cookie
export const castRouter = Router();
castRouter.post(
  '/ballots',
  validateBody(castBallotSchema),
  votingController.castBallot,
);
castRouter.get('/receipts/:ciphertextHash', votingController.verifyReceipt);
