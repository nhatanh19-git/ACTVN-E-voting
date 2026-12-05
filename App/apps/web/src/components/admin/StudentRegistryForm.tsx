import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../../lib/apiClient';
import { Button, Card, CardContent, Input } from '../ui';
import type { AdminUserItem } from '../../types/admin';

type RegistryKind = 'faculties' | 'classes' | 'students';
interface RegistryOption { id: string; code: string; name: string }

export function StudentRegistryForm({ users }: { users: AdminUserItem[] }) {
  const [kind, setKind] = useState<RegistryKind>('students');
  const client = useQueryClient();
  const faculties = useQuery({
    queryKey: ['registry', 'faculties'],
    queryFn: () => apiFetch<{ data: RegistryOption[] }>('/api/v1/students/faculties'),
  });
  const classes = useQuery({
    queryKey: ['registry', 'classes'],
    queryFn: () => apiFetch<{ data: RegistryOption[] }>('/api/v1/students/classes'),
  });
  const create = useMutation({
    mutationFn: (fields: Record<string, FormDataEntryValue>) => apiFetch(
      kind === 'students' ? '/api/v1/students' : `/api/v1/students/${kind}`,
      { method: 'POST', body: JSON.stringify(fields) },
    ),
    onSuccess: () => { void client.invalidateQueries({ queryKey: ['registry'] }); },
  });

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    try {
      await create.mutateAsync(Object.fromEntries(new FormData(form)));
      form.reset();
    } catch {
      // Lỗi được hiển thị bên dưới biểu mẫu.
    }
  }

  return (
    <Card className="mb-5">
      <CardContent className="p-5">
        <details>
          <summary className="cursor-pointer font-semibold">Hồ sơ sinh viên, khoa và lớp</summary>
          <label className="mt-3 block">
            Loại hồ sơ
            <select className="ml-3 rounded border p-2" value={kind} disabled={create.isPending}
              onChange={(event) => { setKind(event.target.value as RegistryKind); create.reset(); }}>
              <option value="students">Hồ sơ sinh viên</option>
              <option value="faculties">Khoa</option>
              <option value="classes">Lớp</option>
            </select>
          </label>
          <form key={kind} onSubmit={submit} className="mt-3 flex flex-wrap items-end gap-3">
            {kind === 'students' ? (
              <>
                <label>Mã sinh viên<Input name="studentCode" required minLength={4} maxLength={32} /></label>
                <label>Họ tên<Input name="fullName" required minLength={2} maxLength={255} /></label>
                <label>Lớp<select name="classId" required defaultValue="" className="block rounded border p-2">
                  <option value="" disabled>Chọn lớp</option>
                  {classes.data?.data.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                </select></label>
                <label>Tài khoản<select name="userId" required defaultValue="" className="block rounded border p-2">
                  <option value="" disabled>Chọn tài khoản</option>
                  {users.filter((user) => user.role === 'VOTER' && user.status === 'ACTIVE').map((user) =>
                    <option key={user.id} value={user.id}>{user.username}</option>,
                  )}
                </select></label>
              </>
            ) : (
              <>
                <label>Mã<Input name="code" required minLength={2} maxLength={32} /></label>
                <label>Tên<Input name="name" required minLength={2} maxLength={255} /></label>
                {kind === 'classes' && (
                  <label>Khoa<select name="facultyId" required defaultValue="" className="block rounded border p-2">
                    <option value="" disabled>Chọn khoa</option>
                    {faculties.data?.data.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                  </select></label>
                )}
              </>
            )}
            <Button type="submit" disabled={create.isPending}>Lưu hồ sơ</Button>
          </form>
          {(create.error || faculties.error || classes.error) && (
            <p role="alert" className="mt-2 text-red-700">{create.error?.message ?? faculties.error?.message ?? classes.error?.message}</p>
          )}
          {create.isSuccess && <p role="status" className="mt-2 text-teal-700">Đã lưu hồ sơ.</p>}
        </details>
      </CardContent>
    </Card>
  );
}

