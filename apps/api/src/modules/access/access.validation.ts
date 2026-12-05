import { z } from 'zod';

export const roleCodeSchema = z.enum([
  'VOTER',
  'COMMITTEE',
  'SUPERVISOR',
  'SYSTEM_ADMIN',
]);

export const assignRoleSchema = z.object({
  userId: z.string().uuid('userId phải là UUID hợp lệ.'),
  roleCode: roleCodeSchema,
  electionId: z.string().uuid('electionId phải là UUID hợp lệ.').nullable(),
  basisReference: z
    .string()
    .trim()
    .min(3, 'Căn cứ / số quyết định tối thiểu 3 ký tự.')
    .max(255)
    .optional(),
});

export type RoleCode = z.infer<typeof roleCodeSchema>;
export type AssignRoleInput = z.infer<typeof assignRoleSchema>;
