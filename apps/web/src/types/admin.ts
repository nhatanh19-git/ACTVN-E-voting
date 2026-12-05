import type { UserRoleCode } from './ui';

export type AccountStatus = 'ACTIVE' | 'LOCKED' | 'DISABLED';

export interface AdminUserItem {
  id: string;
  username: string;
  email: string;
  fullName: string;
  role: UserRoleCode;
  status: AccountStatus;
  mfaEnabled: boolean;
}

export interface RoleAssignmentItem {
  id: string;
  username: string;
  fullName: string;
  role: UserRoleCode;
  electionCode: string;
  basisReference: string;
  assignedAt: string;
}

export interface SystemConfigData {
  sessionTimeoutMinutes: number;
  timeBucketMinutes: number;
  maxConcurrentSessions: number;
}

export interface BackupRecord {
  id: string;
  createdAt: string;
  sizeLabel: string;
}
