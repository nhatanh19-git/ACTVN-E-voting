import { prisma } from '../../core/db.js';
import { ConflictError } from '../../core/errors.js';

export interface AuthUserRecord {
  id: string;
  username: string;
  email: string;
  passwordHash: string;
  status: 'ACTIVE' | 'LOCKED' | 'DISABLED';
  failedLoginCount: number;
  lockedUntil: Date | null;
  mfaEnabled: boolean;
  fullName?: string;
  unitName?: string;
  primaryRole: 'VOTER' | 'COMMITTEE' | 'SUPERVISOR' | 'SYSTEM_ADMIN';
}

export interface AuthSessionRecord {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: Date;
  revokedAt: Date | null;
}

export interface AuthRepository {
  findUserByUsername(username: string): Promise<AuthUserRecord | null>;
  findUserById(userId: string): Promise<AuthUserRecord | null>;
  incrementFailedLogin(
    userId: string,
    nextCount: number,
    lockedUntil: Date | null,
  ): Promise<void>;
  resetFailedLogin(userId: string): Promise<void>;
  createSession(
    userId: string,
    tokenHash: string,
    expiresAt: Date,
  ): Promise<AuthSessionRecord>;
  findActiveSessionByTokenHash(tokenHash: string): Promise<AuthSessionRecord | null>;
  revokeSessionByTokenHash(tokenHash: string): Promise<void>;
  revokeAllUserSessions(userId: string): Promise<void>;
  updatePasswordHash(userId: string, newHash: string): Promise<void>;
}

export class PrismaAuthRepository implements AuthRepository {
  private async resolveStudentProfile(userId: string) {
    const student = await prisma.student.findUnique({
      where: { userId },
      select: { fullName: true, studentClass: { select: { name: true } } },
    });
    return student ? { fullName: student.fullName, unitName: student.studentClass.name } : {};
  }

  private async resolvePrimaryRole(
    userId: string,
  ): Promise<AuthUserRecord['primaryRole']> {
    const assignments = await prisma.userRole.findMany({
      where: { userId, revokedAt: null },
      include: { role: { select: { code: true } } },
    });
    const codes = assignments.map((a) => a.role.code);
    if (codes.includes('SYSTEM_ADMIN')) return 'SYSTEM_ADMIN';
    if (codes.includes('SUPERVISOR')) return 'SUPERVISOR';
    if (codes.includes('COMMITTEE')) return 'COMMITTEE';
    return 'VOTER';
  }

  async findUserByUsername(username: string): Promise<AuthUserRecord | null> {
    const user = await prisma.user.findUnique({
      where: { username },
      select: {
        id: true,
        username: true,
        email: true,
        passwordHash: true,
        status: true,
        failedLoginCount: true,
        lockedUntil: true,
        mfaEnabled: true,
      },
    });
    if (!user) return null;
    const primaryRole = await this.resolvePrimaryRole(user.id);
    return { ...user, primaryRole, ...(primaryRole === 'VOTER' ? await this.resolveStudentProfile(user.id) : {}) };
  }

  async findUserById(userId: string): Promise<AuthUserRecord | null> {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        username: true,
        email: true,
        passwordHash: true,
        status: true,
        failedLoginCount: true,
        lockedUntil: true,
        mfaEnabled: true,
      },
    });
    if (!user) return null;
    const primaryRole = await this.resolvePrimaryRole(user.id);
    return { ...user, primaryRole, ...(primaryRole === 'VOTER' ? await this.resolveStudentProfile(user.id) : {}) };
  }

  async incrementFailedLogin(
    userId: string,
    nextCount: number,
    lockedUntil: Date | null,
  ): Promise<void> {
    await prisma.user.update({
      where: { id: userId },
      data: {
        failedLoginCount: nextCount,
        lockedUntil,
      },
    });
  }

  async resetFailedLogin(userId: string): Promise<void> {
    await prisma.user.update({
      where: { id: userId },
      data: {
        failedLoginCount: 0,
        lockedUntil: null,
      },
    });
  }

  async createSession(
    userId: string,
    tokenHash: string,
    expiresAt: Date,
  ): Promise<AuthSessionRecord> {
    return prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(914733)`;
      const settings = await tx.systemSettings.findUnique({ where: { id: 1 } });
      const active = await tx.userSession.count({ where: { revokedAt: null, expiresAt: { gt: new Date() } } });
      if (active >= (settings?.maxConcurrentSessions ?? 500)) {
        throw new ConflictError('Đã đạt giới hạn phiên hoạt động. Hãy thử lại sau.');
      }
      return tx.userSession.create({ data: { userId, tokenHash, expiresAt } });
    });
  }

  async findActiveSessionByTokenHash(
    tokenHash: string,
  ): Promise<AuthSessionRecord | null> {
    return prisma.userSession.findFirst({
      where: {
        tokenHash,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
    });
  }

  async revokeSessionByTokenHash(tokenHash: string): Promise<void> {
    await prisma.userSession.updateMany({
      where: { tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async revokeAllUserSessions(userId: string): Promise<void> {
    await prisma.userSession.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async updatePasswordHash(userId: string, newHash: string): Promise<void> {
    await prisma.user.update({
      where: { id: userId },
      data: { passwordHash: newHash },
    });
  }
}
