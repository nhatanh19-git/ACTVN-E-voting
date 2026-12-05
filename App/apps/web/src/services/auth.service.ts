import { ApiError, apiFetch } from '../lib/apiClient';
import type { AuthUser, LoginRequest, LoginResponse } from '../types/auth';

interface BackendUserDTO {
  id: string;
  username: string;
  email: string;
  mfaEnabled: boolean;
  fullName?: string;
  unitName?: string;
  role: AuthUser['role'];
}

function mapUser(dto: BackendUserDTO): AuthUser {
  return {
    id: dto.id,
    username: dto.username,
    fullName: dto.fullName ?? dto.username,
    role: dto.role,
    unitName: dto.unitName ?? '',
    mfaRequired: dto.mfaEnabled,
  };
}

export const authService = {
  async login(payload: LoginRequest): Promise<LoginResponse> {
    const res = await apiFetch<{ user: BackendUserDTO }>('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return { user: mapUser(res.user) };
  },

  async getCurrentSession(): Promise<AuthUser | null> {
    try {
      const res = await apiFetch<{ user: BackendUserDTO }>('/api/v1/auth/me');
      return mapUser(res.user);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        return null;
      }
      throw err;
    }
  },

  async logout(): Promise<void> {
    await apiFetch<void>('/api/v1/auth/logout', { method: 'POST' });
  },
};
