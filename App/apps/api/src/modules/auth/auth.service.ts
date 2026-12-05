import {
  generateRandomToken,
  hashPassword,
  sha256Hex,
  verifyPassword,
} from '../../core/crypto.js';
import { ForbiddenError, UnauthorizedError } from '../../core/errors.js';
import type { AuthRepository, AuthUserRecord } from './auth.repository.js';
import type { ChangePasswordInput, LoginInput } from './auth.validation.js';

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_DURATION_MS = 15 * 60 * 1000;
const SESSION_TTL_MS = 15 * 60 * 1000;

export interface AuthenticatedUserDTO {
  id: string;
  username: string;
  email: string;
  mfaEnabled: boolean;
  fullName?: string;
  unitName?: string;
  role: 'VOTER' | 'COMMITTEE' | 'SUPERVISOR' | 'SYSTEM_ADMIN';
}

function toUserDTO(user: AuthUserRecord): AuthenticatedUserDTO {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    mfaEnabled: user.mfaEnabled,
    fullName: user.fullName,
    unitName: user.unitName,
    role: user.primaryRole,
  };
}

export class AuthService {
  constructor(
    private readonly repo: AuthRepository,
    private readonly sessionTtl = async () => SESSION_TTL_MS,
  ) {}

  async login(
    input: LoginInput,
    now: Date = new Date(),
  ): Promise<{ user: AuthenticatedUserDTO; sessionToken: string; sessionTtl: number }> {
    const user = await this.repo.findUserByUsername(input.username);

    // Thông báo lỗi chung (FR-AUTH-01) để chống dò tài khoản
    if (!user) {
      throw new UnauthorizedError('Thông tin đăng nhập không chính xác.');
    }

    if (user.status === 'DISABLED' || user.status === 'LOCKED') {
      throw new ForbiddenError('Tài khoản hiện đang bị khóa hoặc vô hiệu hóa.');
    }

    if (user.lockedUntil && user.lockedUntil > now) {
      throw new ForbiddenError(
        'Tài khoản tạm thời bị khóa do đăng nhập sai nhiều lần.',
      );
    }

    const isMatch = await verifyPassword(input.password, user.passwordHash);
    if (!isMatch) {
      const nextCount = user.failedLoginCount + 1;
      const lockedUntil =
        nextCount >= MAX_FAILED_ATTEMPTS
          ? new Date(now.getTime() + LOCK_DURATION_MS)
          : null;
      await this.repo.incrementFailedLogin(user.id, nextCount, lockedUntil);
      throw new UnauthorizedError('Thông tin đăng nhập không chính xác.');
    }

    if (user.failedLoginCount > 0 || user.lockedUntil) {
      await this.repo.resetFailedLogin(user.id);
    }

    const rawToken = generateRandomToken(32);
    const tokenHash = sha256Hex(rawToken);
    const sessionTtl = await this.sessionTtl();
    const expiresAt = new Date(now.getTime() + sessionTtl);

    await this.repo.createSession(user.id, tokenHash, expiresAt);

    return {
      user: toUserDTO(user),
      sessionToken: rawToken,
      sessionTtl,
    };
  }

  async verifySession(rawToken: string | undefined): Promise<AuthenticatedUserDTO> {
    if (!rawToken) {
      throw new UnauthorizedError();
    }
    const tokenHash = sha256Hex(rawToken);
    const session = await this.repo.findActiveSessionByTokenHash(tokenHash);
    if (!session) {
      throw new UnauthorizedError();
    }
    const user = await this.repo.findUserById(session.userId);
    if (!user || user.status !== 'ACTIVE') {
      throw new UnauthorizedError();
    }
    return toUserDTO(user);
  }

  async logout(rawToken: string | undefined): Promise<void> {
    if (!rawToken) return;
    await this.repo.revokeSessionByTokenHash(sha256Hex(rawToken));
  }

  async changePassword(
    userId: string,
    input: ChangePasswordInput,
  ): Promise<void> {
    const user = await this.repo.findUserById(userId);
    if (!user) {
      throw new UnauthorizedError();
    }
    const ok = await verifyPassword(input.currentPassword, user.passwordHash);
    if (!ok) {
      throw new UnauthorizedError('Mật khẩu hiện tại không chính xác.');
    }
    const newHash = await hashPassword(input.newPassword);
    await this.repo.updatePasswordHash(user.id, newHash);
    await this.repo.revokeAllUserSessions(user.id);
  }
}
