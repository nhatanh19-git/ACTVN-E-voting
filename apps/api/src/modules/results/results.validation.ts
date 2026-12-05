import { z } from 'zod';

export const recordPreliminaryResultSchema = z.object({
  tallyRunId: z.string().uuid('tallyRunId phải là UUID hợp lệ.'),
  totalCredentialsIssued: z.number().int().min(0),
  totalBallotsCast: z.number().int().min(0),
  merkleRoot: z.string().trim().length(64),
  resultHash: z.string().trim().length(64),
  tallyWorkerImageHash: z.string().trim().length(64),
  candidateResults: z
    .array(
      z.object({
        contestId: z.string().uuid(),
        candidateId: z.string().uuid().nullable(),
        selectionKind: z.enum(['CANDIDATE', 'UNDERVOTE', 'OVERVOTE', 'WRITEIN']),
        voteCount: z.number().int().min(0),
        outcome: z.enum([
          'ELECTED',
          'NOT_ELECTED',
          'NEEDS_DECISION',
          'STATISTIC',
        ]),
      }),
    )
    .min(1),
});

export const publishResultSchema = z.object({
  electionResultId: z.string().uuid('electionResultId phải là UUID hợp lệ.'),
});

export type RecordPreliminaryResultInput = z.infer<
  typeof recordPreliminaryResultSchema
>;
export type PublishResultInput = z.infer<typeof publishResultSchema>;
