import type {
  AdminUserItem,
  BackupRecord,
  RoleAssignmentItem,
  SystemConfigData,
} from '../types/admin';

export const MOCK_ADMIN_USERS: AdminUserItem[] = [
  {
    id: 'u-voter-01',
    username: 'AT180101',
    email: 'at180101@actvn.edu.vn',
    fullName: 'Lê Minh Tuấn',
    role: 'VOTER',
    status: 'ACTIVE',
    mfaEnabled: false,
  },
  {
    id: 'u-comm-01',
    username: 'btc_an',
    email: 'an.nv@actvn.edu.vn',
    fullName: 'Nguyễn Văn An',
    role: 'COMMITTEE',
    status: 'ACTIVE',
    mfaEnabled: true,
  },
  {
    id: 'u-sup-01',
    username: 'gs_binh',
    email: 'binh.tt@actvn.edu.vn',
    fullName: 'Trần Thị Bình',
    role: 'SUPERVISOR',
    status: 'ACTIVE',
    mfaEnabled: true,
  },
  {
    id: 'u-admin-01',
    username: 'admin',
    email: 'admin@actvn.edu.vn',
    fullName: 'Quản trị Hệ thống',
    role: 'SYSTEM_ADMIN',
    status: 'ACTIVE',
    mfaEnabled: true,
  },
];

export const MOCK_ROLE_ASSIGNMENTS: RoleAssignmentItem[] = [
  {
    id: 'ra-01',
    username: 'btc_an',
    fullName: 'Nguyễn Văn An',
    role: 'COMMITTEE',
    electionCode: 'BCH-DOAN-2026',
    basisReference: 'QĐ-142/ĐTN-HV',
    assignedAt: '09:00 · 25/11/2026',
  },
  {
    id: 'ra-02',
    username: 'gs_binh',
    fullName: 'Trần Thị Bình',
    role: 'SUPERVISOR',
    electionCode: 'BCH-DOAN-2026',
    basisReference: 'QĐ-143/BGS-HV',
    assignedAt: '09:15 · 25/11/2026',
  },
];

export const MOCK_SYSTEM_CONFIG: SystemConfigData = {
  sessionTimeoutMinutes: 15,
  timeBucketMinutes: 15,
  maxConcurrentSessions: 500,
};

export const MOCK_BACKUPS: BackupRecord[] = [
  {
    id: 'bk-01',
    createdAt: '02:00 · 01/12/2026',
    sizeLabel: '128 MB',
  },
  {
    id: 'bk-02',
    createdAt: '02:00 · 30/11/2026',
    sizeLabel: '124 MB',
  },
];
