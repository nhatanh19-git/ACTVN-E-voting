import { prisma } from '../../core/db.js';

export type UserStatus = 'ACTIVE' | 'LOCKED' | 'DISABLED';

export interface UserRecord {
  id: string;
  username: string;
  email: string;
  status: UserStatus;
  mfaEnabled: boolean;
  roles?: string[];
  createdAt: Date;
  updatedAt: Date;
}

export interface UsersRepository {
  list(params: {
    cursor?: string;
    limit: number;
    status?: UserStatus;
  }): Promise<UserRecord[]>;
  findById(id: string): Promise<UserRecord | null>;
  findByUsernameOrEmail(
    username: string,
    email: string,
  ): Promise<UserRecord | null>;
  create(data: {
    username: string;
    email: string;
    passwordHash: string;
  }): Promise<UserRecord>;
  update(
    id: string,
    data: { email?: string; mfaEnabled?: boolean },
  ): Promise<UserRecord>;
  updateStatus(id: string, status: UserStatus): Promise<UserRecord>;
}

const USER_PUBLIC_SELECT = {
  id: true,
  username: true,
  email: true,
  status: true,
  mfaEnabled: true,
  createdAt: true,
  updatedAt: true,
} as const;

export class PrismaUsersRepository implements UsersRepository {
  async list(params: {
    cursor?: string;
    limit: number;
    status?: UserStatus;
  }): Promise<UserRecord[]> {
    const users = await prisma.user.findMany({
      where: params.status ? { status: params.status } : undefined,
      take: params.limit,
      ...(params.cursor ? { skip: 1, cursor: { id: params.cursor } } : {}),
      orderBy: { createdAt: 'desc' },
      select: {
        ...USER_PUBLIC_SELECT,
        roleAssignments: { where: { revokedAt: null }, select: { role: { select: { code: true } } } },
      },
    });
    const priority = ['SYSTEM_ADMIN', 'SUPERVISOR', 'COMMITTEE', 'VOTER'];
    return users.map(({ roleAssignments, ...user }) => ({
      ...user, roles: priority.filter((code) => roleAssignments.some((item) => item.role.code === code)),
    }));
  }

  async findById(id: string): Promise<UserRecord | null> {
    return prisma.user.findUnique({
      where: { id },
      select: USER_PUBLIC_SELECT,
    });
  }

  async findByUsernameOrEmail(
    username: string,
    email: string,
  ): Promise<UserRecord | null> {
    return prisma.user.findFirst({
      where: { OR: [{ username }, { email }] },
      select: USER_PUBLIC_SELECT,
    });
  }

  async create(data: {
    username: string;
    email: string;
    passwordHash: string;
  }): Promise<UserRecord> {
    return prisma.user.create({
      data,
      select: USER_PUBLIC_SELECT,
    });
  }

  async update(
    id: string,
    data: { email?: string; mfaEnabled?: boolean },
  ): Promise<UserRecord> {
    return prisma.user.update({
      where: { id },
      data,
      select: USER_PUBLIC_SELECT,
    });
  }

  async updateStatus(id: string, status: UserStatus): Promise<UserRecord> {
    return prisma.user.update({
      where: { id },
      data: {
        status,
        ...(status === 'ACTIVE'
          ? { failedLoginCount: 0, lockedUntil: null }
          : {}),
      },
      select: USER_PUBLIC_SELECT,
    });
  }
}
