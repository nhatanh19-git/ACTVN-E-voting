import type { UserRoleCode } from './ui';

export interface AuthUser {
  id: string;
  username: string;
  fullName: string;
  role: UserRoleCode;
  unitName: string;
  mfaRequired?: boolean;
}

export interface LoginRequest {
  username: string;
  password: string;
}

export interface LoginResponse {
  user: AuthUser;
}
