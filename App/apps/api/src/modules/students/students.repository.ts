import { prisma } from '../../core/db.js';

export interface FacultyRecord {
  id: string;
  code: string;
  name: string;
}

export interface ClassRecord {
  id: string;
  facultyId: string;
  code: string;
  name: string;
  cohort: string | null;
}

export interface StudentRecord {
  id: string;
  userId: string | null;
  studentCode: string;
  fullName: string;
  classId: string;
  status: string;
}

export interface StudentsRepository {
  listFaculties(): Promise<FacultyRecord[]>;
  findFacultyByCode(code: string): Promise<FacultyRecord | null>;
  findFacultyById(id: string): Promise<FacultyRecord | null>;
  createFaculty(data: { code: string; name: string }): Promise<FacultyRecord>;

  listClasses(facultyId?: string): Promise<ClassRecord[]>;
  findClassByCode(code: string): Promise<ClassRecord | null>;
  findClassById(id: string): Promise<ClassRecord | null>;
  createClass(data: {
    facultyId: string;
    code: string;
    name: string;
    cohort?: string;
  }): Promise<ClassRecord>;

  listStudents(params: {
    classId?: string;
    cursor?: string;
    limit: number;
  }): Promise<StudentRecord[]>;
  findStudentByCode(studentCode: string): Promise<StudentRecord | null>;
  findStudentByUserId(userId: string): Promise<StudentRecord | null>;
  createStudent(data: {
    studentCode: string;
    fullName: string;
    classId: string;
    userId?: string;
  }): Promise<StudentRecord>;
}

export class PrismaStudentsRepository implements StudentsRepository {
  async listFaculties(): Promise<FacultyRecord[]> {
    return prisma.faculty.findMany({ orderBy: { code: 'asc' } });
  }

  async findFacultyByCode(code: string): Promise<FacultyRecord | null> {
    return prisma.faculty.findUnique({ where: { code } });
  }

  async findFacultyById(id: string): Promise<FacultyRecord | null> {
    return prisma.faculty.findUnique({ where: { id } });
  }

  async createFaculty(data: {
    code: string;
    name: string;
  }): Promise<FacultyRecord> {
    return prisma.faculty.create({ data });
  }

  async listClasses(facultyId?: string): Promise<ClassRecord[]> {
    return prisma.class.findMany({
      where: facultyId ? { facultyId } : undefined,
      orderBy: { code: 'asc' },
    });
  }

  async findClassByCode(code: string): Promise<ClassRecord | null> {
    return prisma.class.findUnique({ where: { code } });
  }

  async findClassById(id: string): Promise<ClassRecord | null> {
    return prisma.class.findUnique({ where: { id } });
  }

  async createClass(data: {
    facultyId: string;
    code: string;
    name: string;
    cohort?: string;
  }): Promise<ClassRecord> {
    return prisma.class.create({ data });
  }

  async listStudents(params: {
    classId?: string;
    cursor?: string;
    limit: number;
  }): Promise<StudentRecord[]> {
    return prisma.student.findMany({
      where: params.classId ? { classId: params.classId } : undefined,
      take: params.limit,
      ...(params.cursor ? { skip: 1, cursor: { id: params.cursor } } : {}),
      orderBy: { studentCode: 'asc' },
    });
  }

  async findStudentByCode(studentCode: string): Promise<StudentRecord | null> {
    return prisma.student.findUnique({ where: { studentCode } });
  }

  async findStudentByUserId(userId: string): Promise<StudentRecord | null> {
    return prisma.student.findUnique({ where: { userId } });
  }

  async createStudent(data: {
    studentCode: string;
    fullName: string;
    classId: string;
    userId?: string;
  }): Promise<StudentRecord> {
    return prisma.student.create({ data });
  }
}
