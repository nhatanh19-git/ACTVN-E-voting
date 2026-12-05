import { z } from 'zod';

export const importVotersSchema = z.object({
  entries: z
    .array(
      z.object({
        studentCode: z.string().trim().min(4).max(32),
        unitSnapshot: z.string().trim().min(2).max(128),
      }),
    )
    .min(1, 'Danh sách nhập phải có ít nhất 1 sinh viên.')
    .max(5000, 'Tối đa 5.000 dòng mỗi lần nhập.'),
});

export const listVotersQuerySchema = z.object({
  cursor: z.string().uuid().optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
  unitSnapshot: z.string().trim().optional(),
  search: z.string().trim().max(128).optional(),
});

export type ImportVotersInput = z.infer<typeof importVotersSchema>;
export type ListVotersQuery = z.infer<typeof listVotersQuerySchema>;
