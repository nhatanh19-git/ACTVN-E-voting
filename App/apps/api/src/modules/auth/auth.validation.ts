import { z } from 'zod';

export const loginSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, 'Tên đăng nhập tối thiểu 3 ký tự.')
    .max(64, 'Tên đăng nhập tối đa 64 ký tự.'),
  password: z
    .string()
    .min(6, 'Mật khẩu tối thiểu 6 ký tự.')
    .max(128, 'Mật khẩu tối đa 128 ký tự.'),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Vui lòng nhập mật khẩu hiện tại.'),
  newPassword: z
    .string()
    .min(8, 'Mật khẩu mới tối thiểu 8 ký tự.')
    .max(128, 'Mật khẩu mới tối đa 128 ký tự.'),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
