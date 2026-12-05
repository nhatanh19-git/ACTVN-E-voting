import { z } from 'zod';

export const issueCredentialSchema = z.object({
  blindedMessage: z
    .string()
    .trim()
    .min(16, 'blindedMessage không hợp lệ.')
    .max(2048),
});

export const castBallotSchema = z.object({
  electionId: z.string().uuid('electionId phải là UUID hợp lệ.'),
  token: z.string().trim().min(16, 'token không hợp lệ.').max(512),
  signature: z.string().trim().min(16, 'signature không hợp lệ.').max(2048),
  ciphertextBase64: z
    .string()
    .trim()
    .min(16, 'ciphertextBase64 không hợp lệ.')
    .max(65536),
});

export type IssueCredentialInput = z.infer<typeof issueCredentialSchema>;
export type CastBallotInput = z.infer<typeof castBallotSchema>;
