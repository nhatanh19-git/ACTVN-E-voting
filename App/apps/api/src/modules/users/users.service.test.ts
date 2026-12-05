import { beforeEach, describe, expect, it } from 'vitest';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../../core/errors.js';
import type {
  UserRecord,
  UsersRepository,
  UserStatus,
} from './users.repository.js';
import { UsersService } from './users.service.js';

class InMemoryUsersRepository implements UsersRepository {
  users: (UserRecord & { passwordHash: string })[] = [];

  async list(params: {
    cursor?: string;
    limit: number;
    status?: UserStatus;
  }): Promise<UserRecord[]> {
    return this.users
      .filter((u) => !params.status || u.status === params.status)
      .slice(0, params.limit)
      .map(({ passwordHash: _pw, ...pub }) => pub);
  }

  async findById(id: string): Promise<UserRecord | null> {
    const found = this.users.find((u) => u.id === id);
    if (!found) return null;
    const { passwordHash: _pw, ...pub } = found;
    return pub;
  }

  async findByUsernameOrEmail(
    username: string,
    email: string,
  ): Promise<UserRecord | null> {
    const found = this.users.find(
      (u) => u.username === username || u.email === email,
    );
    if (!found) return null;
    const { passwordHash: _pw, ...pub } = found;
    return pub;
  }

  async create(data: {
    username: string;
    email: string;
    passwordHash: string;
  }): Promise<UserRecord> {
    const rec = {
      id: `u-${this.users.length + 1}`,
      username: data.username,
      email: data.email,
      passwordHash: data.passwordHash,
      status: 'ACTIVE' as const,
      mfaEnabled: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.users.push(rec);
    const { passwordHash: _pw, ...pub } = rec;
    return pub;
  }

  async update(
    id: string,
    data: { email?: string; mfaEnabled?: boolean },
  ): Promise<UserRecord> {
    const found = this.users.find((u) => u.id === id)!;
    if (data.email !== undefined) found.email = data.email;
    if (data.mfaEnabled !== undefined) found.mfaEnabled = data.mfaEnabled;
    found.updatedAt = new Date();
    const { passwordHash: _pw, ...pub } = found;
    return pub;
  }

  async updateStatus(id: string, status: UserStatus): Promise<UserRecord> {
    const found = this.users.find((u) => u.id === id)!;
    found.status = status;
    found.updatedAt = new Date();
    const { passwordHash: _pw, ...pub } = found;
    return pub;
  }
}

describe('UsersService', () => {
  let repo: InMemoryUsersRepository;
  let service: UsersService;

  beforeEach(() => {
    repo = new InMemoryUsersRepository();
    service = new UsersService(repo);
  });

  it('tạo tài khoản mới với mật khẩu đã hash và không trả về passwordHash', async () => {
    const created = await service.createUser({
      username: 'AT180102',
      email: 'at180102@actvn.edu.vn',
      password: 'Password123!',
    });

    expect(created.username).toBe('AT180102');
    expect('passwordHash' in created).toBe(false);
    expect(repo.users[0].passwordHash.startsWith('scrypt:')).toBe(true);
  });

  it('từ chối tạo tài khoản trùng username hoặc email', async () => {
    await service.createUser({
      username: 'AT180102',
      email: 'at180102@actvn.edu.vn',
      password: 'Password123!',
    });

    await expect(
      service.createUser({
        username: 'AT180102',
        email: 'other@actvn.edu.vn',
        password: 'Password123!',
      }),
    ).rejects.toThrow(ConflictError);
  });

  it('chặn Admin tự khóa tài khoản của chính mình (SoD-05)', async () => {
    const created = await service.createUser({
      username: 'admin1',
      email: 'admin1@actvn.edu.vn',
      password: 'Password123!',
    });

    await expect(service.lockUser(created.id, created.id)).rejects.toThrow(
      ForbiddenError,
    );
  });

  it('khóa và mở khóa tài khoản khác thành công', async () => {
    const target = await service.createUser({
      username: 'AT180103',
      email: 'at180103@actvn.edu.vn',
      password: 'Password123!',
    });

    const locked = await service.lockUser('admin-id', target.id);
    expect(locked.status).toBe('LOCKED');

    const unlocked = await service.unlockUser(target.id);
    expect(unlocked.status).toBe('ACTIVE');
  });

  it('trả về NotFoundError khi truy vấn tài khoản không tồn tại', async () => {
    await expect(service.getUserById('non-existent')).rejects.toThrow(
      NotFoundError,
    );
  });
});
