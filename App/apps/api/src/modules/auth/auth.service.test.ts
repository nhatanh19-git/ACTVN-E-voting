import { beforeEach, describe, expect, it } from 'vitest';
import { hashPassword, sha256Hex } from '../../core/crypto.js';
import { ForbiddenError, UnauthorizedError } from '../../core/errors.js';
import type {
  AuthRepository,
  AuthSessionRecord,
  AuthUserRecord,
} from './auth.repository.js';
import { AuthService } from './auth.service.js';

class InMemoryAuthRepository implements AuthRepository {
  users: AuthUserRecord[] = [];
  sessions: AuthSessionRecord[] = [];

  async findUserByUsername(username: string): Promise<AuthUserRecord | null> {
    return this.users.find((u) => u.username === username) ?? null;
  }

  async findUserById(userId: string): Promise<AuthUserRecord | null> {
    return this.users.find((u) => u.id === userId) ?? null;
  }

  async incrementFailedLogin(
    userId: string,
    nextCount: number,
    lockedUntil: Date | null,
  ): Promise<void> {
    const user = this.users.find((u) => u.id === userId);
    if (user) {
      user.failedLoginCount = nextCount;
      user.lockedUntil = lockedUntil;
    }
  }

  async resetFailedLogin(userId: string): Promise<void> {
    const user = this.users.find((u) => u.id === userId);
    if (user) {
      user.failedLoginCount = 0;
      user.lockedUntil = null;
    }
  }

  async createSession(
    userId: string,
    tokenHash: string,
    expiresAt: Date,
  ): Promise<AuthSessionRecord> {
    const rec: AuthSessionRecord = {
      id: `sess-${this.sessions.length + 1}`,
      userId,
      tokenHash,
      expiresAt,
      revokedAt: null,
    };
    this.sessions.push(rec);
    return rec;
  }

  async findActiveSessionByTokenHash(
    tokenHash: string,
  ): Promise<AuthSessionRecord | null> {
    const now = new Date();
    return (
      this.sessions.find(
        (s) =>
          s.tokenHash === tokenHash && s.revokedAt === null && s.expiresAt > now,
      ) ?? null
    );
  }

  async revokeSessionByTokenHash(tokenHash: string): Promise<void> {
    for (const s of this.sessions) {
      if (s.tokenHash === tokenHash && s.revokedAt === null) {
        s.revokedAt = new Date();
      }
    }
  }

  async revokeAllUserSessions(userId: string): Promise<void> {
    for (const s of this.sessions) {
      if (s.userId === userId && s.revokedAt === null) {
        s.revokedAt = new Date();
      }
    }
  }

  async updatePasswordHash(userId: string, newHash: string): Promise<void> {
    const user = this.users.find((u) => u.id === userId);
    if (user) {
      user.passwordHash = newHash;
    }
  }
}

describe('AuthService', () => {
  let repo: InMemoryAuthRepository;
  let service: AuthService;

  beforeEach(async () => {
    repo = new InMemoryAuthRepository();
    repo.users.push({
      id: 'u-1',
      username: 'AT180101',
      email: 'at180101@actvn.edu.vn',
      passwordHash: await hashPassword('Secret123!'),
      status: 'ACTIVE',
      failedLoginCount: 0,
      lockedUntil: null,
      mfaEnabled: false,
      primaryRole: 'VOTER',
    });
    service = new AuthService(repo);
  });

  it('đăng nhập thành công và tạo session hash trong DB', async () => {
    const res = await service.login({
      username: 'AT180101',
      password: 'Secret123!',
    });

    expect(res.user.username).toBe('AT180101');
    expect(res.sessionToken).toHaveLength(64);
    expect(repo.sessions).toHaveLength(1);
    expect(repo.sessions[0].tokenHash).toBe(sha256Hex(res.sessionToken));
  });

  it('trả về UnauthorizedError chung và tăng bộ đếm khi sai mật khẩu', async () => {
    await expect(
      service.login({ username: 'AT180101', password: 'WrongPassword' }),
    ).rejects.toThrow(UnauthorizedError);

    expect(repo.users[0].failedLoginCount).toBe(1);
  });

  it('tạm khóa tài khoản sau 5 lần đăng nhập sai liên tiếp', async () => {
    for (let i = 0; i < 5; i += 1) {
      await expect(
        service.login({ username: 'AT180101', password: 'WrongPassword' }),
      ).rejects.toThrow(UnauthorizedError);
    }

    expect(repo.users[0].lockedUntil).not.toBeNull();

    await expect(
      service.login({ username: 'AT180101', password: 'Secret123!' }),
    ).rejects.toThrow(ForbiddenError);
  });

  it('thu hồi session khi logout', async () => {
    const { sessionToken } = await service.login({
      username: 'AT180101',
      password: 'Secret123!',
    });

    await expect(service.verifySession(sessionToken)).resolves.toMatchObject({
      username: 'AT180101',
    });

    await service.logout(sessionToken);

    await expect(service.verifySession(sessionToken)).rejects.toThrow(
      UnauthorizedError,
    );
  });

  it('đổi mật khẩu thành công và thu hồi toàn bộ phiên cũ', async () => {
    const { sessionToken } = await service.login({
      username: 'AT180101',
      password: 'Secret123!',
    });

    await service.changePassword('u-1', {
      currentPassword: 'Secret123!',
      newPassword: 'NewPassword456!',
    });

    await expect(service.verifySession(sessionToken)).rejects.toThrow(
      UnauthorizedError,
    );

    const relogin = await service.login({
      username: 'AT180101',
      password: 'NewPassword456!',
    });
    expect(relogin.user.username).toBe('AT180101');
  });
});
