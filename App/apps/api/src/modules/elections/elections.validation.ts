import { z } from 'zod';

export const createElectionSchema = z
  .object({
    code: z
      .string()
      .trim()
      .min(3)
      .max(64)
      .regex(/^[a-zA-Z0-9_-]+$/, 'Mã cuộc bầu cử chỉ chứa chữ, số, - và _'),
    title: z.string().trim().min(5).max(255),
    electionType: z.string().trim().min(2).max(64),
    openAt: z.coerce.date(),
    closeAt: z.coerce.date(),
    disclosureLevel: z.enum(['M0', 'M1', 'M2', 'M3']).default('M1'),
    minGroupSizeK: z.coerce.number().int().min(3).max(100).default(5),
  })
  .refine((d) => d.closeAt > d.openAt, {
    message: 'Thời gian đóng phiếu phải sau thời gian mở phiếu.',
    path: ['closeAt'],
  });

export const updateElectionConfigSchema = z
  .object({
    title: z.string().trim().min(5).max(255),
    openAt: z.coerce.date(),
    closeAt: z.coerce.date(),
    disclosureLevel: z.enum(['M0', 'M1', 'M2', 'M3']),
    minGroupSizeK: z.coerce.number().int().min(3).max(100),
    publicKey: z.string().trim().min(16).optional(),
    blindSignPublicKey: z.string().trim().min(16).optional(),
    version: z.number().int().min(1),
  })
  .refine((d) => d.closeAt > d.openAt, {
    message: 'Thời gian đóng phiếu phải sau thời gian mở phiếu.',
    path: ['closeAt'],
  });

export const createContestSchema = z
  .object({
    title: z.string().trim().min(3).max(255),
    seats: z.coerce.number().int().min(1).max(100).default(1),
    minSelections: z.coerce.number().int().min(0).default(0),
    maxSelections: z.coerce.number().int().min(1).default(1),
    displayOrder: z.coerce.number().int().min(0).default(1),
  })
  .refine((d) => d.maxSelections >= d.minSelections, {
    message: 'maxSelections phải lớn hơn hoặc bằng minSelections.',
    path: ['maxSelections'],
  });

export const requestApprovalSchema = z.object({
  approvalType: z.enum([
    'LOCK_CONFIG',
    'TALLY_START',
    'PUBLISH',
    'EXTEND',
    'CANCEL',
  ]),
  reason: z.string().trim().max(500).optional(),
});

export const decideApprovalSchema = z.object({
  decision: z.enum(['APPROVED', 'REJECTED']),
  reason: z.string().trim().min(5, 'Lý do quyết định tối thiểu 5 ký tự.').max(500),
});

export type CreateElectionInput = z.infer<typeof createElectionSchema>;
export type UpdateElectionConfigInput = z.infer<typeof updateElectionConfigSchema>;
export type CreateContestInput = z.infer<typeof createContestSchema>;
export type RequestApprovalInput = z.infer<typeof requestApprovalSchema>;
export type DecideApprovalInput = z.infer<typeof decideApprovalSchema>;
