import { ConflictError, NotFoundError } from '../../core/errors.js';
import type {
  ClassRecord,
  FacultyRecord,
  StudentRecord,
  StudentsRepository,
} from './students.repository.js';
import type {
  CreateClassInput,
  CreateFacultyInput,
  CreateStudentInput,
  ListStudentsQuery,
} from './students.validation.js';

export class StudentsService {
  constructor(private readonly repo: StudentsRepository) {}

  async listFaculties(): Promise<FacultyRecord[]> {
    return this.repo.listFaculties();
  }

  async createFaculty(input: CreateFacultyInput): Promise<FacultyRecord> {
    const code = input.code.toUpperCase();
    const existing = await this.repo.findFacultyByCode(code);
    if (existing) {
      throw new ConflictError(`Mã khoa "${code}" đã tồn tại.`);
    }
    return this.repo.createFaculty({ code, name: input.name });
  }

  async listClasses(facultyId?: string): Promise<ClassRecord[]> {
    return this.repo.listClasses(facultyId);
  }

  async createClass(input: CreateClassInput): Promise<ClassRecord> {
    const faculty = await this.repo.findFacultyById(input.facultyId);
    if (!faculty) {
      throw new NotFoundError('Không tìm thấy khoa.');
    }
    const code = input.code.toUpperCase();
    const existing = await this.repo.findClassByCode(code);
    if (existing) {
      throw new ConflictError(`Mã lớp "${code}" đã tồn tại.`);
    }
    return this.repo.createClass({
      facultyId: input.facultyId,
      code,
      name: input.name,
      cohort: input.cohort,
    });
  }

  async listStudents(query: ListStudentsQuery): Promise<StudentRecord[]> {
    return this.repo.listStudents(query);
  }

  async createStudent(input: CreateStudentInput): Promise<StudentRecord> {
    const cls = await this.repo.findClassById(input.classId);
    if (!cls) {
      throw new NotFoundError('Không tìm thấy lớp học.');
    }

    const studentCode = input.studentCode.toUpperCase();
    const existingCode = await this.repo.findStudentByCode(studentCode);
    if (existingCode) {
      throw new ConflictError(`Mã sinh viên "${studentCode}" đã tồn tại.`);
    }

    if (input.userId) {
      const existingUser = await this.repo.findStudentByUserId(input.userId);
      if (existingUser) {
        throw new ConflictError(
          'Tài khoản người dùng này đã được liên kết với một sinh viên khác.',
        );
      }
    }

    return this.repo.createStudent({
      studentCode,
      fullName: input.fullName,
      classId: input.classId,
      userId: input.userId,
    });
  }

  /**
   * Chống IDOR: Sinh viên chỉ được xem hồ sơ gắn với chính userId từ phiên đăng nhập.
   */
  async getMyStudentProfile(userId: string): Promise<StudentRecord> {
    const student = await this.repo.findStudentByUserId(userId);
    if (!student) {
      throw new NotFoundError('Tài khoản chưa được liên kết hồ sơ sinh viên.');
    }
    return student;
  }
}
