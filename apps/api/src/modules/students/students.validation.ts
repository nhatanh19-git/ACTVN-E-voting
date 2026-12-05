import { z } from 'zod';

export const createFacultySchema = z.object({
  code: z.string().trim().min(2).max(32),
  name: z.string().trim().min(2).max(255),
});

export const createClassSchema = z.object({
  facultyId: z.string().uuid('facultyId phải là UUID hợp lệ.'),
  code: z.string().trim().min(2).max(32),
  name: z.string().trim().min(2).max(255),
  cohort: z.string().trim().max(16).optional(),
});

export const createStudentSchema = z.object({
  studentCode: z
    .string()
    .trim()
    .min(4, 'Mã sinh viên tối thiểu 4 ký tự.')
    .max(32),
  fullName: z.string().trim().min(2).max(255),
  classId: z.string().uuid('classId phải là UUID hợp lệ.'),
  userId: z.string().uuid('userId phải là UUID hợp lệ.').optional(),
});

export const listStudentsQuerySchema = z.object({
  classId: z.string().uuid().optional(),
  cursor: z.string().uuid().optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
});

export type CreateFacultyInput = z.infer<typeof createFacultySchema>;
export type CreateClassInput = z.infer<typeof createClassSchema>;
export type CreateStudentInput = z.infer<typeof createStudentSchema>;
export type ListStudentsQuery = z.infer<typeof listStudentsQuerySchema>;
