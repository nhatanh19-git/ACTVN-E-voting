import { z } from 'zod';

export const createCandidateSchema = z.object({
  contestId: z.string().uuid('contestId phải là UUID hợp lệ.'),
  studentId: z.string().uuid('studentId phải là UUID hợp lệ.').optional(),
  studentCode: z.string().trim().min(4).max(32).optional(),
  fullName: z.string().trim().min(2).max(255),
  unitName: z.string().trim().max(128).optional(),
  bioSummary: z.string().trim().max(2000).optional(),
  displayOrder: z.coerce.number().int().min(0).default(0),
});

export const updateCandidateSchema = z.object({
  fullName: z.string().trim().min(2).max(255).optional(),
  unitName: z.string().trim().max(128).optional(),
  bioSummary: z.string().trim().max(2000).optional(),
  displayOrder: z.coerce.number().int().min(0).optional(),
});

export type CreateCandidateInput = z.infer<typeof createCandidateSchema>;
export type UpdateCandidateInput = z.infer<typeof updateCandidateSchema>;
