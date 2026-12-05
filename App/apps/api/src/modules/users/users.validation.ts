import { z } from 'zod';

export const createUserSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, 'Tên đăng nhập tối thiểu 3 ký tự.')
    .max(64, 'Tên đăng nhập tối đa 64 ký tự.')
    .regex(/^[a-zA-Z0-9_.-]+$/, 'Tên đăng nhập chỉ chứa chữ, số và _ . -'),
  email: z.string().trim().email('Email không hợp lệ.').max(255),
  password: z
    .string()
    .min(8, 'Mật khẩu tối thiểu 8 ký tự.')
    .max(128, 'Mật khẩu tối đa 128 ký tự.'),
});

export const updateUserSchema = z.object({
  email: z.string().trim().email('Email không hợp lệ.').max(255).optional(),
  mfaEnabled: z.boolean().optional(),
});

export const listUsersQuerySchema = z.object({
  cursor: z.string().uuid().optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
  status: z.enum(['ACTIVE', 'LOCKED', 'DISABLED']).optional(),
});

export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
export type ListUsersQuery = z.infer<typeof listUsersQuerySchema>;
