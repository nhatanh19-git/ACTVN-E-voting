import type { NextFunction, Response } from 'express';
import type { AuthenticatedRequest } from '../auth/auth.controller.js';
import type { StudentsService } from './students.service.js';
import {
  listStudentsQuerySchema,
  type CreateClassInput,
  type CreateFacultyInput,
  type CreateStudentInput,
} from './students.validation.js';

export class StudentsController {
  constructor(private readonly studentsService: StudentsService) {}

  listFaculties = async (
    _req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const data = await this.studentsService.listFaculties();
      res.status(200).json({ data });
    } catch (err) {
      next(err);
    }
  };

  createFaculty = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const created = await this.studentsService.createFaculty(
        req.body as CreateFacultyInput,
      );
      res.status(201).json({ data: created });
    } catch (err) {
      next(err);
    }
  };

  listClasses = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const facultyId =
        typeof req.query.facultyId === 'string'
          ? req.query.facultyId
          : undefined;
      const data = await this.studentsService.listClasses(facultyId);
      res.status(200).json({ data });
    } catch (err) {
      next(err);
    }
  };

  createClass = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const created = await this.studentsService.createClass(
        req.body as CreateClassInput,
      );
      res.status(201).json({ data: created });
    } catch (err) {
      next(err);
    }
  };

  listStudents = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const query = listStudentsQuerySchema.parse(req.query);
      const data = await this.studentsService.listStudents(query);
      res.status(200).json({ data });
    } catch (err) {
      next(err);
    }
  };

  createStudent = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const created = await this.studentsService.createStudent(
        req.body as CreateStudentInput,
      );
      res.status(201).json({ data: created });
    } catch (err) {
      next(err);
    }
  };

  getMyProfile = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const profile = await this.studentsService.getMyStudentProfile(
        req.authUser!.id,
      );
      res.status(200).json({ data: profile });
    } catch (err) {
      next(err);
    }
  };
}
