import { beforeEach, describe, expect, it } from 'vitest';
import { ConflictError, NotFoundError } from '../../core/errors.js';
import type {
  ClassRecord,
  FacultyRecord,
  StudentRecord,
  StudentsRepository,
} from './students.repository.js';
import { StudentsService } from './students.service.js';

class InMemoryStudentsRepository implements StudentsRepository {
  faculties: FacultyRecord[] = [];
  classes: ClassRecord[] = [];
  students: StudentRecord[] = [];

  async listFaculties(): Promise<FacultyRecord[]> {
    return this.faculties;
  }

  async findFacultyByCode(code: string): Promise<FacultyRecord | null> {
    return this.faculties.find((f) => f.code === code) ?? null;
  }

  async findFacultyById(id: string): Promise<FacultyRecord | null> {
    return this.faculties.find((f) => f.id === id) ?? null;
  }

  async createFaculty(data: {
    code: string;
    name: string;
  }): Promise<FacultyRecord> {
    const rec: FacultyRecord = {
      id: `fac-${this.faculties.length + 1}`,
      ...data,
    };
    this.faculties.push(rec);
    return rec;
  }

  async listClasses(facultyId?: string): Promise<ClassRecord[]> {
    return this.classes.filter((c) => !facultyId || c.facultyId === facultyId);
  }

  async findClassByCode(code: string): Promise<ClassRecord | null> {
    return this.classes.find((c) => c.code === code) ?? null;
  }

  async findClassById(id: string): Promise<ClassRecord | null> {
    return this.classes.find((c) => c.id === id) ?? null;
  }

  async createClass(data: {
    facultyId: string;
    code: string;
    name: string;
    cohort?: string;
  }): Promise<ClassRecord> {
    const rec: ClassRecord = {
      id: `cls-${this.classes.length + 1}`,
      facultyId: data.facultyId,
      code: data.code,
      name: data.name,
      cohort: data.cohort ?? null,
    };
    this.classes.push(rec);
    return rec;
  }

  async listStudents(params: {
    classId?: string;
    cursor?: string;
    limit: number;
  }): Promise<StudentRecord[]> {
    return this.students
      .filter((s) => !params.classId || s.classId === params.classId)
      .slice(0, params.limit);
  }

  async findStudentByCode(studentCode: string): Promise<StudentRecord | null> {
    return this.students.find((s) => s.studentCode === studentCode) ?? null;
  }

  async findStudentByUserId(userId: string): Promise<StudentRecord | null> {
    return this.students.find((s) => s.userId === userId) ?? null;
  }

  async createStudent(data: {
    studentCode: string;
    fullName: string;
    classId: string;
    userId?: string;
  }): Promise<StudentRecord> {
    const rec: StudentRecord = {
      id: `stu-${this.students.length + 1}`,
      userId: data.userId ?? null,
      studentCode: data.studentCode,
      fullName: data.fullName,
      classId: data.classId,
      status: 'ACTIVE',
    };
    this.students.push(rec);
    return rec;
  }
}

describe('StudentsService', () => {
  let repo: InMemoryStudentsRepository;
  let service: StudentsService;

  beforeEach(() => {
    repo = new InMemoryStudentsRepository();
    service = new StudentsService(repo);
  });

  it('tạo Khoa -> Lớp -> Sinh viên thành công và chuẩn hóa mã in hoa', async () => {
    const faculty = await service.createFaculty({
      code: 'attt',
      name: 'Khoa An toàn thông tin',
    });
    const cls = await service.createClass({
      facultyId: faculty.id,
      code: 'at18a',
      name: 'Lớp AT18A',
      cohort: 'AT18',
    });
    const student = await service.createStudent({
      studentCode: 'at180101',
      fullName: 'Lê Minh Tuấn',
      classId: cls.id,
      userId: 'u-1',
    });

    expect(faculty.code).toBe('ATTT');
    expect(cls.code).toBe('AT18A');
    expect(student.studentCode).toBe('AT180101');
  });

  it('chặn tạo sinh viên trùng mã sinh viên hoặc trùng userId', async () => {
    const faculty = await service.createFaculty({
      code: 'ATTT',
      name: 'Khoa ATTT',
    });
    const cls = await service.createClass({
      facultyId: faculty.id,
      code: 'AT18A',
      name: 'Lớp AT18A',
    });
    await service.createStudent({
      studentCode: 'AT180101',
      fullName: 'Lê Minh Tuấn',
      classId: cls.id,
      userId: 'u-1',
    });

    await expect(
      service.createStudent({
        studentCode: 'AT180101',
        fullName: 'Sinh viên khác',
        classId: cls.id,
      }),
    ).rejects.toThrow(ConflictError);

    await expect(
      service.createStudent({
        studentCode: 'AT180102',
        fullName: 'Sinh viên khác',
        classId: cls.id,
        userId: 'u-1',
      }),
    ).rejects.toThrow(ConflictError);
  });

  it('trả về NotFoundError khi lớp không tồn tại hoặc tài khoản chưa gắn hồ sơ', async () => {
    await expect(
      service.createStudent({
        studentCode: 'AT180101',
        fullName: 'Lê Minh Tuấn',
        classId: 'missing-class',
      }),
    ).rejects.toThrow(NotFoundError);

    await expect(service.getMyStudentProfile('u-unknown')).rejects.toThrow(
      NotFoundError,
    );
  });
});
