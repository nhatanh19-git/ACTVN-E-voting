import { createRequire } from 'node:module';
import { hashPassword } from '../apps/api/dist/core/crypto.js';

const require = createRequire(new URL('../apps/api/package.json', import.meta.url));
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await hashPassword('Demo@12345');

  // 1. Tạo 4 vai trò chuẩn
  const [roleAdmin, roleCommittee, roleSupervisor, roleVoter] =
    await Promise.all([
      prisma.role.upsert({
        where: { code: 'SYSTEM_ADMIN' },
        update: {},
        create: { code: 'SYSTEM_ADMIN', name: 'Quản trị hệ thống' },
      }),
      prisma.role.upsert({
        where: { code: 'COMMITTEE' },
        update: {},
        create: { code: 'COMMITTEE', name: 'Ban tổ chức' },
      }),
      prisma.role.upsert({
        where: { code: 'SUPERVISOR' },
        update: {},
        create: { code: 'SUPERVISOR', name: 'Giám sát viên' },
      }),
      prisma.role.upsert({
        where: { code: 'VOTER' },
        update: {},
        create: { code: 'VOTER', name: 'Sinh viên' },
      }),
    ]);

  // 2. Tạo 4 tài khoản demo (dữ liệu giả lập, không dùng dữ liệu sinh viên thật)
  const admin = await prisma.user.upsert({
    where: { username: 'admin' },
    update: {},
    create: {
      username: 'admin',
      email: 'admin@actvn.demo',
      passwordHash,
    },
  });
  const btc = await prisma.user.upsert({
    where: { username: 'btc_an' },
    update: {},
    create: {
      username: 'btc_an',
      email: 'btc@actvn.demo',
      passwordHash,
    },
  });
  const gs = await prisma.user.upsert({
    where: { username: 'gs_binh' },
    update: {},
    create: {
      username: 'gs_binh',
      email: 'gs@actvn.demo',
      passwordHash,
    },
  });
  const sv = await prisma.user.upsert({
    where: { username: 'AT180101' },
    update: {},
    create: {
      username: 'AT180101',
      email: 'at180101@actvn.demo',
      passwordHash,
    },
  });

  // Gán quyền SYSTEM_ADMIN toàn cục cho admin
  const existingAdminRole = await prisma.userRole.findFirst({
    where: { userId: admin.id, roleId: roleAdmin.id, electionId: null },
  });
  if (!existingAdminRole) {
    await prisma.userRole.create({
      data: {
        userId: admin.id,
        roleId: roleAdmin.id,
        electionId: null,
        basisReference: 'DEMO-INIT',
        assignedBy: admin.id,
      },
    });
  }

  // 3. Tạo Khoa, Lớp và Hồ sơ sinh viên giả lập
  const faculty = await prisma.faculty.upsert({
    where: { code: 'ATTT' },
    update: {},
    create: { code: 'ATTT', name: 'Khoa An toàn thông tin' },
  });
  const cls = await prisma.class.upsert({
    where: { code: 'AT18A' },
    update: {},
    create: {
      code: 'AT18A',
      name: 'Lớp AT18A',
      cohort: 'AT18',
      facultyId: faculty.id,
    },
  });
  const student = await prisma.student.upsert({
    where: { studentCode: 'AT180101' },
    update: {},
    create: {
      studentCode: 'AT180101',
      fullName: 'Lê Minh Tuấn (Demo)',
      classId: cls.id,
      userId: sv.id,
    },
  });

  // 4. Tạo cuộc bầu cử mẫu đang mở (OPEN)
  const now = new Date();
  const openAt = new Date(now.getTime() - 60 * 60 * 1000);
  const closeAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

  let election = await prisma.election.findUnique({
    where: { code: 'BCH-DOAN-DEMO-2026' },
  });

  if (!election) {
    election = await prisma.election.create({
      data: {
        code: 'BCH-DOAN-DEMO-2026',
        title: 'Bầu cử Ban Chấp hành Đoàn Học viện (Demo)',
        electionType: 'BCH_DOAN',
        state: 'OPEN',
        openAt,
        closeAt,
        publicKey: 'demo-election-public-key-1234567890',
        blindSignPublicKey: 'demo-blind-sign-public-key-1234567890',
        disclosureLevel: 'M1',
        minGroupSizeK: 5,
        createdBy: btc.id,
      },
    });

    const contest = await prisma.contest.create({
      data: {
        electionId: election.id,
        title: 'Ủy viên Ban Chấp hành Đoàn Học viện',
        seats: 2,
        minSelections: 0,
        maxSelections: 2,
        displayOrder: 1,
      },
    });

    await prisma.candidate.createMany({
      data: [
        {
          contestId: contest.id,
          fullName: 'Nguyễn Hoàng Nam',
          unitName: 'Chi đoàn AT18A',
          bioSummary: 'Bí thư Chi đoàn AT18A (Ứng viên mẫu)',
          displayOrder: 1,
        },
        {
          contestId: contest.id,
          fullName: 'Trần Thu Hà',
          unitName: 'Chi đoàn CT18B',
          bioSummary: 'Ủy viên BCH Liên chi đoàn (Ứng viên mẫu)',
          displayOrder: 2,
        },
        {
          contestId: contest.id,
          fullName: 'Phạm Đức Anh',
          unitName: 'Chi đoàn DT18C',
          bioSummary: 'Chủ nhiệm CLB ATTT (Ứng viên mẫu)',
          displayOrder: 3,
        },
      ],
    });

    await prisma.eligibleVoter.create({
      data: {
        electionId: election.id,
        studentId: student.id,
        unitSnapshot: 'Lớp AT18A · Khoa ATTT',
        isEligible: true,
      },
    });

    await prisma.userRole.createMany({
      data: [
        {
          userId: btc.id,
          roleId: roleCommittee.id,
          electionId: election.id,
          basisReference: 'QD-DEMO-01',
          assignedBy: admin.id,
        },
        {
          userId: gs.id,
          roleId: roleSupervisor.id,
          electionId: election.id,
          basisReference: 'QD-DEMO-02',
          assignedBy: admin.id,
        },
        {
          userId: sv.id,
          roleId: roleVoter.id,
          electionId: election.id,
          basisReference: 'QD-DEMO-03',
          assignedBy: admin.id,
        },
      ],
      skipDuplicates: true,
    });
  }

  console.log('Seed dữ liệu demo thành công!');
  console.log('Tài khoản (mật khẩu chung: Demo@12345):');
  console.log(' - Admin:       admin');
  console.log(' - Ban tổ chức: btc_an');
  console.log(' - Giám sát:    gs_binh');
  console.log(' - Sinh viên:   AT180101');
}

main()
  .catch((err) => {
    console.error('Lỗi seed:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
