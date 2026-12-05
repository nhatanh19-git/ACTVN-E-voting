import { hashPassword } from '../../core/crypto.js';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../../core/errors.js';
import type { UserRecord, UsersRepository } from './users.repository.js';
import type {
  CreateUserInput,
  ListUsersQuery,
  UpdateUserInput,
} from './users.validation.js';

export class UsersService {
  constructor(private readonly repo: UsersRepository) {}

  async listUsers(query: ListUsersQuery): Promise<UserRecord[]> {
    return this.repo.list(query);
  }

  async getUserById(id: string): Promise<UserRecord> {
    const user = await this.repo.findById(id);
    if (!user) {
      throw new NotFoundError('Không tìm thấy tài khoản.');
    }
    return user;
  }

  async createUser(input: CreateUserInput): Promise<UserRecord> {
    const existing = await this.repo.findByUsernameOrEmail(
      input.username,
      input.email,
    );
    if (existing) {
      throw new ConflictError('Tên đăng nhập hoặc email đã tồn tại.');
    }

    const passwordHash = await hashPassword(input.password);
    return this.repo.create({
      username: input.username,
      email: input.email,
      passwordHash,
    });
  }

  async updateUser(id: string, input: UpdateUserInput): Promise<UserRecord> {
    await this.getUserById(id);
    return this.repo.update(id, input);
  }

  async lockUser(actorUserId: string, targetUserId: string): Promise<UserRecord> {
    if (actorUserId === targetUserId) {
      throw new ForbiddenError('Không thể tự khóa tài khoản của chính mình (SoD-05).');
    }
    await this.getUserById(targetUserId);
    return this.repo.updateStatus(targetUserId, 'LOCKED');
  }

  async unlockUser(targetUserId: string): Promise<UserRecord> {
    await this.getUserById(targetUserId);
    return this.repo.updateStatus(targetUserId, 'ACTIVE');
  }
}
