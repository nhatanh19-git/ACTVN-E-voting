import type { AuthUser } from '../types/auth';

export const MOCK_AUTH_USERS: Record<string, AuthUser> = {
  AT180101: {
    id: 'u-voter-01',
    username: 'AT180101',
    fullName: 'Lê Minh Tuấn',
    role: 'VOTER',
    unitName: 'Lớp AT18A · ATTT',
  },
  btc_an: {
    id: 'u-comm-01',
    username: 'btc_an',
    fullName: 'Nguyễn Văn An',
    role: 'COMMITTEE',
    unitName: 'Ban Tổ chức Bầu cử',
    mfaRequired: true,
  },
  gs_binh: {
    id: 'u-sup-01',
    username: 'gs_binh',
    fullName: 'Trần Thị Bình',
    role: 'SUPERVISOR',
    unitName: 'Ban Giám sát',
    mfaRequired: true,
  },
  admin: {
    id: 'u-admin-01',
    username: 'admin',
    fullName: 'Quản trị Hệ thống',
    role: 'SYSTEM_ADMIN',
    unitName: 'Trung tâm CNTT',
    mfaRequired: true,
  },
};
