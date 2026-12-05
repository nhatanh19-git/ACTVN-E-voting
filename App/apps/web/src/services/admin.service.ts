import { apiFetch } from '../lib/apiClient';
import type {
  AdminUserItem,
  BackupRecord,
  RoleAssignmentItem,
  SystemConfigData,
} from '../types/admin';

interface BackendUserItem {
  id: string;
  username: string;
  email: string;
  status: 'ACTIVE' | 'LOCKED' | 'DISABLED';
  mfaEnabled: boolean;
  roles: AdminUserItem['role'][];
}

export const adminService = {
  async listUsers(): Promise<AdminUserItem[]> {
    const res = await apiFetch<{ data: BackendUserItem[] }>('/api/v1/users?limit=200');
    return res.data.map((u) => ({
      id: u.id,
      username: u.username,
      email: u.email,
      fullName: u.username,
      role: u.roles[0] ?? 'VOTER',
      status: u.status,
      mfaEnabled: u.mfaEnabled,
    }));
  },

  async toggleUserLock(userId: string): Promise<AdminUserItem> {
    const users = await this.listUsers();
    const target = users.find((u) => u.id === userId);
    const action = target?.status === 'LOCKED' ? 'unlock' : 'lock';
    const res = await apiFetch<{ data: BackendUserItem }>(
      `/api/v1/users/${userId}/${action}`,
      { method: 'POST' },
    );
    return {
      id: res.data.id,
      username: res.data.username,
      email: res.data.email,
      fullName: res.data.username,
      role: 'VOTER',
      status: res.data.status,
      mfaEnabled: res.data.mfaEnabled,
    };
  },

  async listRoleAssignments(electionId?: string): Promise<RoleAssignmentItem[]> {
    if (!electionId) return [];
    const res = await apiFetch<{
      data: {
        id: string;
        userId: string;
        roleCode: RoleAssignmentItem['role'];
        electionId: string | null;
        basisReference: string | null;
        assignedAt: string;
      }[];
    }>(`/api/v1/access/elections/${electionId}/roles`);

    return res.data.map((r) => ({
      id: r.id,
      username: r.userId,
      fullName: r.userId,
      role: r.roleCode,
      electionCode: r.electionId ?? 'GLOBAL',
      basisReference: r.basisReference ?? '—',
      assignedAt: new Date(r.assignedAt).toLocaleString('vi-VN'),
    }));
  },

  async getSystemConfig(): Promise<SystemConfigData> {
    const { data } = await apiFetch<{ data: SystemConfigData }>('/api/v1/settings');
    return data;
  },

  async updateSystemConfig(next: SystemConfigData): Promise<SystemConfigData> {
    const { data } = await apiFetch<{ data: SystemConfigData }>('/api/v1/settings', {
      method: 'PUT', body: JSON.stringify(next),
    });
    return data;
  },

  async listBackups(): Promise<BackupRecord[]> {
    const { data } = await apiFetch<{ data: BackupRecord[] }>('/api/v1/settings/backups');
    return data;
  },

  async triggerBackup(): Promise<BackupRecord> {
    const { data } = await apiFetch<{ data: BackupRecord }>('/api/v1/settings/backups', { method: 'POST' });
    return data;
  },
};
