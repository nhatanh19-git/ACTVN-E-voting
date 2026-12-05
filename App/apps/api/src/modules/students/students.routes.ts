import { Router } from 'express';
import { csrfProtection } from '../../core/csrf.js';
import { validateBody } from '../../core/validate.js';
import { requireRole } from '../access/access.routes.js';
import { requireAuth } from '../auth/auth.routes.js';
import { StudentsController } from './students.controller.js';
import { PrismaStudentsRepository } from './students.repository.js';
import { StudentsService } from './students.service.js';
import {
  createClassSchema,
  createFacultySchema,
  createStudentSchema,
} from './students.validation.js';

const studentsRepository = new PrismaStudentsRepository();
export const studentsService = new StudentsService(studentsRepository);
const studentsController = new StudentsController(studentsService);

export const studentsRouter = Router();

studentsRouter.use(requireAuth);

// Hồ sơ của chính sinh viên đang đăng nhập (chống IDOR)
studentsRouter.get('/me/profile', studentsController.getMyProfile);

// Khoa & Lớp
studentsRouter.get(
  '/faculties',
  requireRole(['SYSTEM_ADMIN', 'COMMITTEE']),
  studentsController.listFaculties,
);
studentsRouter.post(
  '/faculties',
  csrfProtection,
  requireRole(['SYSTEM_ADMIN']),
  validateBody(createFacultySchema),
  studentsController.createFaculty,
);

studentsRouter.get(
  '/classes',
  requireRole(['SYSTEM_ADMIN', 'COMMITTEE']),
  studentsController.listClasses,
);
studentsRouter.post(
  '/classes',
  csrfProtection,
  requireRole(['SYSTEM_ADMIN']),
  validateBody(createClassSchema),
  studentsController.createClass,
);

// Danh sách sinh viên
studentsRouter.get(
  '/',
  requireRole(['SYSTEM_ADMIN', 'COMMITTEE']),
  studentsController.listStudents,
);
studentsRouter.post(
  '/',
  csrfProtection,
  requireRole(['SYSTEM_ADMIN']),
  validateBody(createStudentSchema),
  studentsController.createStudent,
);
