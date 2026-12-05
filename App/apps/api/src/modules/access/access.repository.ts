import { ConflictError, NotFoundError } from '../../core/errors.js';
import { prisma } from '../../core/db.js';
import type { RoleCode } from './access.validation.js';

export interface RoleAssignmentRecord {
  id: string;
  userId: string;
  roleCode: RoleCode;
  electionId: string | null;
  basisReference: string | null;
  assignedBy: string;
  assignedAt: Date;
  revokedAt: Date | null;
}

export interface AccessRepository {
  findActiveRolesForUser(
    userId: string,
    electionId?: string | null,
  ): Promise<RoleAssignmentRecord[]>;
  findRoleIdByCode(code: RoleCode): Promise<string | null>;
  createAssignment(data: {
    userId: string;
    roleId: string;
    electionId: string | null;
    basisReference: string | null;
    assignedBy: string;
  }): Promise<RoleAssignmentRecord>;
  revokeAssignment(assignmentId: string): Promise<boolean>;
  listAssignmentsByElection(electionId: string): Promise<RoleAssignmentRecord[]>;
}

export class PrismaAccessRepository implements AccessRepository {
  async findActiveRolesForUser(
    userId: string,
    electionId?: string | null,
  ): Promise<RoleAssignmentRecord[]> {
    const rows = await prisma.userRole.findMany({
      where: {
        userId,
        revokedAt: null,
        ...(electionId !== undefined
          ? { OR: [{ electionId }, { electionId: null }] }
          : {}),
      },
      include: { role: true },
    });

    return rows.map((r) => ({
      id: r.id,
      userId: r.userId,
      roleCode: r.role.code as RoleCode,
      electionId: r.electionId,
      basisReference: r.basisReference,
      assignedBy: r.assignedBy,
      assignedAt: r.assignedAt,
      revokedAt: r.revokedAt,
    }));
  }

  async findRoleIdByCode(code: RoleCode): Promise<string | null> {
    const role = await prisma.role.findUnique({
      where: { code },
      select: { id: true },
    });
    return role?.id ?? null;
  }

  async createAssignment(data: {
    userId: string;
    roleId: string;
    electionId: string | null;
    basisReference: string | null;
    assignedBy: string;
  }): Promise<RoleAssignmentRecord> {
    const created = await prisma.$transaction(async (tx) => {
      if (data.electionId) {
        const elections = await tx.$queryRaw<{ id: string }[]>`
          SELECT id FROM core.elections WHERE id = ${data.electionId}::uuid FOR UPDATE
        `;
        if (!elections.length) throw new NotFoundError('Không tìm thấy cuộc bầu cử.');
      }
      const users = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM core.users WHERE id = ${data.userId}::uuid FOR UPDATE`;
      if (!users.length) throw new NotFoundError('Không tìm thấy tài khoản.');
      const role = await tx.role.findUniqueOrThrow({ where: { id: data.roleId } });
      const assigned = await tx.userRole.findMany({
        where: { userId: data.userId, revokedAt: null },
        include: { role: { select: { code: true } } },
      });
      const operational = role.code === 'COMMITTEE' || role.code === 'SUPERVISOR';
      if (role.code === 'SYSTEM_ADMIN' ? assigned.some((item) => item.electionId)
        : assigned.some((item) => item.role.code === 'SYSTEM_ADMIN')) {
        throw new ConflictError('Vai trò quản trị hệ thống phải tách khỏi vai trò nghiệp vụ.');
      }
      if (operational && data.electionId) {
        const opposite = role.code === 'COMMITTEE' ? 'SUPERVISOR' : 'COMMITTEE';
        if (assigned.some((item) => item.electionId === data.electionId && item.role.code === opposite)) {
          throw new ConflictError('Tài khoản đã giữ vai trò điều hành đối lập trong cuộc bầu cử này.');
        }
        const student = await tx.student.findUnique({ where: { userId: data.userId }, select: { id: true } });
        if (student && await tx.candidate.findFirst({
          where: { studentId: student.id, isActive: true, contest: { electionId: data.electionId } },
        })) throw new ConflictError('Ứng viên không thể giữ vai trò điều hành trong cùng cuộc bầu cử.');
      }
      const previous = await tx.userRole.findFirst({
        where: { userId: data.userId, roleId: data.roleId, electionId: data.electionId },
      });
      if (previous && !previous.revokedAt) throw new ConflictError('Tài khoản đã được phân công vai trò này.');
      return previous
        ? tx.userRole.update({
          where: { id: previous.id }, data: { ...data, revokedAt: null, assignedAt: new Date() }, include: { role: true },
        })
        : tx.userRole.create({ data, include: { role: true } });
    });

    return {
      id: created.id,
      userId: created.userId,
      roleCode: created.role.code as RoleCode,
      electionId: created.electionId,
      basisReference: created.basisReference,
      assignedBy: created.assignedBy,
      assignedAt: created.assignedAt,
      revokedAt: created.revokedAt,
    };
  }

  async revokeAssignment(assignmentId: string): Promise<boolean> {
    const res = await prisma.userRole.updateMany({
      where: { id: assignmentId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return res.count > 0;
  }

  async listAssignmentsByElection(
    electionId: string,
  ): Promise<RoleAssignmentRecord[]> {
    const rows = await prisma.userRole.findMany({
      where: { electionId, revokedAt: null },
      include: { role: true },
      orderBy: { assignedAt: 'desc' },
    });

    return rows.map((r) => ({
      id: r.id,
      userId: r.userId,
      roleCode: r.role.code as RoleCode,
      electionId: r.electionId,
      basisReference: r.basisReference,
      assignedBy: r.assignedBy,
      assignedAt: r.assignedAt,
      revokedAt: r.revokedAt,
    }));
  }
}
