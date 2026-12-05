import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { adminService } from '../services/admin.service';
import type { SystemConfigData } from '../types/admin';

export function useAdminUsersQuery() {
  return useQuery({
    queryKey: ['admin', 'users'],
    queryFn: () => adminService.listUsers(),
  });
}

export function useToggleUserLockMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (userId: string) => adminService.toggleUserLock(userId),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'users'] });
    },
  });
}

export function useRoleAssignmentsQuery(electionId: string) {
  return useQuery({
    queryKey: ['admin', 'role-assignments', electionId],
    enabled: Boolean(electionId),
    queryFn: () => adminService.listRoleAssignments(electionId),
  });
}

export function useSystemConfigQuery() {
  return useQuery({
    queryKey: ['admin', 'system-config'],
    queryFn: () => adminService.getSystemConfig(),
  });
}

export function useUpdateSystemConfigMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (next: SystemConfigData) =>
      adminService.updateSystemConfig(next),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'system-config'] });
    },
  });
}

export function useBackupsQuery() {
  return useQuery({
    queryKey: ['admin', 'backups'],
    queryFn: () => adminService.listBackups(),
  });
}

export function useTriggerBackupMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => adminService.triggerBackup(),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'backups'] });
    },
  });
}
