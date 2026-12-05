import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from '../../core/errors.js';
import type {
  AccessRepository,
  RoleAssignmentRecord,
} from './access.repository.js';
import type { AssignRoleInput, RoleCode } from './access.validation.js';

export class AccessService {
  constructor(private readonly repo: AccessRepository) {}

  async hasAnyRole(
    userId: string,
    allowedRoles: RoleCode[],
    electionId?: string | null,
  ): Promise<boolean> {
    const assignments = await this.repo.findActiveRolesForUser(
      userId,
      electionId,
    );

    return assignments.some((a) => {
      if (!allowedRoles.includes(a.roleCode)) return false;
      if (a.roleCode === 'SYSTEM_ADMIN') return a.electionId === null;
      if (!electionId) return true;
      return a.electionId === electionId;
    });
  }

  async assignRole(
    actorUserId: string,
    input: AssignRoleInput,
  ): Promise<RoleAssignmentRecord> {
    // SoD-05: Admin không được tự gán quyền cho chính mình
    if (actorUserId === input.userId) {
      throw new ForbiddenError(
        'Không được phép tự gán vai trò cho chính mình (SoD-05).',
      );
    }

    if (
      (input.roleCode === 'COMMITTEE' || input.roleCode === 'SUPERVISOR') &&
      !input.basisReference
    ) {
      throw new ValidationError(
        'Gán vai trò COMMITTEE hoặc SUPERVISOR bắt buộc phải có căn cứ / số quyết định.',
      );
    }

    if (input.roleCode !== 'SYSTEM_ADMIN' && !input.electionId) {
      throw new ValidationError(
        'Vai trò nghiệp vụ phải gắn với một cuộc bầu cử cụ thể.',
      );
    }

    const existing = await this.repo.findActiveRolesForUser(input.userId);

    // SoD-03: SYSTEM_ADMIN không giữ vai trò nghiệp vụ trong cuộc bầu cử
    const isGlobalAdmin = existing.some((r) => r.roleCode === 'SYSTEM_ADMIN');
    if (isGlobalAdmin && input.roleCode !== 'SYSTEM_ADMIN') {
      throw new ConflictError(
        'Tài khoản SYSTEM_ADMIN không được giữ vai trò nghiệp vụ trong cuộc bầu cử (SoD-03).',
      );
    }
    if (
      input.roleCode === 'SYSTEM_ADMIN' &&
      existing.some((r) => r.electionId !== null)
    ) {
      throw new ConflictError(
        'Tài khoản đang giữ vai trò trong cuộc bầu cử không thể gán SYSTEM_ADMIN (SoD-03).',
      );
    }

    // SoD-01: Một tài khoản không giữ cả COMMITTEE và SUPERVISOR trong cùng cuộc bầu cử
    if (
      input.electionId &&
      (input.roleCode === 'COMMITTEE' || input.roleCode === 'SUPERVISOR')
    ) {
      const opposite: RoleCode =
        input.roleCode === 'COMMITTEE' ? 'SUPERVISOR' : 'COMMITTEE';
      const hasOpposite = existing.some(
        (r) => r.electionId === input.electionId && r.roleCode === opposite,
      );
      if (hasOpposite) {
        throw new ConflictError(
          'Một tài khoản không thể giữ đồng thời COMMITTEE và SUPERVISOR trong cùng cuộc bầu cử (SoD-01).',
        );
      }
    }

    const duplicate = existing.some(
      (r) =>
        r.roleCode === input.roleCode && r.electionId === input.electionId,
    );
    if (duplicate) {
      throw new ConflictError('Tài khoản đã được gán vai trò này.');
    }

    const roleId = await this.repo.findRoleIdByCode(input.roleCode);
    if (!roleId) {
      throw new NotFoundError(`Không tìm thấy vai trò ${input.roleCode}.`);
    }

    return this.repo.createAssignment({
      userId: input.userId,
      roleId,
      electionId: input.electionId,
      basisReference: input.basisReference ?? null,
      assignedBy: actorUserId,
    });
  }

  async revokeRole(assignmentId: string): Promise<void> {
    const ok = await this.repo.revokeAssignment(assignmentId);
    if (!ok) {
      throw new NotFoundError('Không tìm thấy phân công vai trò đang hiệu lực.');
    }
  }

  async listByElection(electionId: string): Promise<RoleAssignmentRecord[]> {
    return this.repo.listAssignmentsByElection(electionId);
  }
}
