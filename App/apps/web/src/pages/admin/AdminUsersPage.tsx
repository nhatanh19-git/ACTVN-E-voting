import { useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useElectionsQuery } from '../../hooks/useElections';
import { apiFetch } from '../../lib/apiClient';
import { Lock, ShieldCheck, Unlock } from 'lucide-react';
import { PortalShellLayout } from '../../layouts/PortalShellLayout';
import {
  Button,
  Input,
  Card,
  CardContent,
  CardHeader,
  ConfirmActionModal,
  StateWrapper,
} from '../../components/ui';
import { useAuth } from '../../hooks/useAuth';
import {
  useAdminUsersQuery,
  useRoleAssignmentsQuery,
  useToggleUserLockMutation,
} from '../../hooks/useAdmin';
import type { AdminUserItem } from '../../types/admin';
import { StudentRegistryForm } from '../../components/admin/StudentRegistryForm';

export function AdminUsersPage() {
  const { user } = useAuth();
  const usersQuery = useAdminUsersQuery();
  const client = useQueryClient();
  const elections = useElectionsQuery().data ?? [];
  const [selection, setSelection] = useState('');
  const electionId = elections.find((e) => e.id === selection)?.id ?? elections[0]?.id ?? '';
  const assignmentsQuery = useRoleAssignmentsQuery(electionId);
  const createUser = useMutation({
    mutationFn: (input: Record<string, FormDataEntryValue>) => apiFetch('/api/v1/users', {
      method: 'POST', body: JSON.stringify(input),
    }),
    onSuccess: () => { void client.invalidateQueries({ queryKey: ['admin', 'users'] }); },
  });
  const changeAssignment = useMutation({
    mutationFn: (input: Record<string, FormDataEntryValue> | string) => typeof input === 'string'
      ? apiFetch(`/api/v1/access/roles/${input}`, { method: 'DELETE' })
      : apiFetch('/api/v1/access/roles', {
        method: 'POST', body: JSON.stringify({ ...input, electionId }),
      }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ['admin'] });
    },
  });
  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    try {
      await createUser.mutateAsync(Object.fromEntries(new FormData(form)));
      form.reset();
      setSuccessMsg('Đã tạo tài khoản.');
    } catch {
      setSuccessMsg(null);
    }
  }
  const toggleLockMutation = useToggleUserLockMutation();

  const [targetUser, setTargetUser] = useState<AdminUserItem | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const users = usersQuery.data ?? [];
  const assignments = assignmentsQuery.data ?? [];

  return (
    <PortalShellLayout
      role="SYSTEM_ADMIN"
      userName={user?.fullName ?? 'Admin'}
      pageTitle="Tài khoản và phân công vai trò"
    >
      <Card className="mb-5">
        <CardContent className="p-5">
          <h2 className="mb-3 font-semibold">Tạo tài khoản</h2>
          <form onSubmit={handleCreate} className="grid items-end gap-3 sm:grid-cols-4">
            <label>Tên đăng nhập<Input name="username" required minLength={3} maxLength={64} /></label>
            <label>Email<Input name="email" required type="email" /></label>
            <label>Mật khẩu<Input name="password" required type="password" minLength={8} maxLength={128} /></label>
            <Button type="submit" disabled={createUser.isPending}>Tạo tài khoản</Button>
          </form>
          {createUser.error && <p role="alert" className="mt-2 text-red-700">{createUser.error.message}</p>}
        </CardContent>
      </Card>
      <StudentRegistryForm users={users} />
      <StateWrapper
        isLoading={usersQuery.isLoading || assignmentsQuery.isLoading}
        error={
          usersQuery.error instanceof Error
            ? usersQuery.error.message
            : toggleLockMutation.error instanceof Error
              ? toggleLockMutation.error.message
              : null
        }
        isEmpty={users.length === 0}
        successMessage={successMsg}
      >
        <div className="space-y-6">
          <Card>
            <CardHeader className="border-b border-slate-100">
              <h2 className="text-base font-bold text-navy-900">
                Danh sách tài khoản hệ thống
              </h2>
              <p className="text-xs text-slate-500">
                Admin không được tự nâng quyền hoặc khóa tài khoản quản trị
                chính mình (SoD-05).
              </p>
            </CardHeader>
            <CardContent className="pt-4">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-600">
                    <tr>
                      <th className="px-4 py-3">Tài khoản</th>
                      <th className="px-4 py-3">Họ tên</th>
                      <th className="px-4 py-3">Vai trò</th>
                      <th className="px-4 py-3">MFA</th>
                      <th className="px-4 py-3">Trạng thái</th>
                      <th className="px-4 py-3 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {users.map((u) => (
                      <tr key={u.id}>
                        <td className="px-4 py-3 font-mono font-medium text-navy-900">
                          {u.username}
                        </td>
                        <td className="px-4 py-3 text-slate-700">{u.fullName}</td>
                        <td className="px-4 py-3 font-mono text-xs text-navy-800">
                          {u.role}
                        </td>
                        <td className="px-4 py-3">
                          {u.mfaEnabled ? (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-teal-700">
                              <ShieldCheck className="h-3.5 w-3.5" /> Đã bật
                            </span>
                          ) : (
                            <span className="text-xs text-slate-400">Chưa bật</span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                              u.status === 'ACTIVE'
                                ? 'bg-teal-50 text-teal-800'
                                : 'bg-red-50 text-red-700'
                            }`}
                          >
                            {u.status === 'ACTIVE' ? 'Hoạt động' : 'Đang khóa'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          {u.id !== user?.id && u.status !== 'DISABLED' && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setTargetUser(u)}
                            >
                              {u.status === 'LOCKED' ? (
                                <>
                                  <Unlock className="h-3.5 w-3.5" /> Mở khóa
                                </>
                              ) : (
                                <>
                                  <Lock className="h-3.5 w-3.5" /> Khóa
                                </>
                              )}
                            </Button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="border-b border-slate-100">
              <h2 className="text-base font-bold text-navy-900">
                Phân công vai trò theo cuộc bầu cử
              </h2>
              {elections.length ? (
                <form className="mt-3 grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-5" onSubmit={(event) => {
                  event.preventDefault();
                  changeAssignment.mutate(Object.fromEntries(new FormData(event.currentTarget)));
                }}>
                  <label>Cuộc bầu cử<select className="block w-full rounded border p-2" value={electionId} onChange={(event) => setSelection(event.target.value)}>
                    {elections.map((e) => <option key={e.id} value={e.id}>{e.code}</option>)}
                  </select></label>
                  <label>Tài khoản<select name="userId" className="block w-full rounded border p-2" required defaultValue="">
                    <option value="" disabled>Chọn tài khoản</option>
                    {users.filter((item) => item.role !== 'SYSTEM_ADMIN' && item.status === 'ACTIVE').map((item) =>
                      <option key={item.id} value={item.id}>{item.username}</option>,
                    )}
                  </select></label>
                  <label>Vai trò<select name="roleCode" className="block w-full rounded border p-2">
                    <option value="SUPERVISOR">Giám sát</option><option value="COMMITTEE">Ban tổ chức</option><option value="VOTER">Cử tri</option>
                  </select></label>
                  <label>Số quyết định<Input name="basisReference" required minLength={3} maxLength={255} /></label>
                  <Button type="submit" disabled={changeAssignment.isPending}>Phân công</Button>
                </form>
              ) : <p>Danh sách cuộc bầu cử đang trống.</p>}
              {(changeAssignment.error || assignmentsQuery.error) && (
                <p role="alert" className="text-red-700">{changeAssignment.error?.message ?? assignmentsQuery.error?.message}</p>
              )}
            </CardHeader>
            <CardContent className="pt-4">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-600">
                    <tr>
                      <th className="px-4 py-3">Cán bộ</th>
                      <th className="px-4 py-3">Vai trò</th>
                      <th className="px-4 py-3">Cuộc bầu cử</th>
                      <th className="px-4 py-3">Số quyết định / Căn cứ</th>
                      <th className="px-4 py-3">Thời điểm gán</th>
                      <th className="px-4 py-3">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {assignments.map((a) => (
                      <tr key={a.id}>
                        <td className="px-4 py-3 font-medium text-navy-900">
                          {users.find((item) => item.id === a.username)?.username ?? a.username}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-navy-700">
                          {a.role}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs">
                          {elections.find((e) => e.id === a.electionCode)?.code ?? a.electionCode}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-gold-600">
                          {a.basisReference}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-500">
                          {a.assignedAt}
                        </td>
                        <td className="px-4 py-3"><Button variant="outline" size="sm" disabled={changeAssignment.isPending} onClick={() => changeAssignment.mutate(a.id)}>Thu hồi</Button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </div>
      </StateWrapper>

      <ConfirmActionModal
        open={targetUser !== null}
        variant={targetUser?.status === 'ACTIVE' ? 'danger' : 'primary'}
        title={
          targetUser?.status === 'LOCKED'
            ? `Mở khóa tài khoản ${targetUser.username}`
            : `Khóa tài khoản ${targetUser?.username}`
        }
        description="Thao tác thay đổi trạng thái tài khoản sẽ được ghi vào nhật ký kiểm toán kỹ thuật."
        isSubmitting={toggleLockMutation.isPending}
        onConfirm={async () => {
          if (!targetUser) return;
          const updated = await toggleLockMutation.mutateAsync(targetUser.id);
          setSuccessMsg(
            `Đã ${updated.status === 'LOCKED' ? 'khóa' : 'mở khóa'} tài khoản ${updated.username}.`,
          );
          setTargetUser(null);
        }}
        onCancel={() => setTargetUser(null)}
      />
    </PortalShellLayout>
  );
}
