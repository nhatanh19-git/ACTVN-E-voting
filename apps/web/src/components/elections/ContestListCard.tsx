import { useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../../lib/apiClient';
import { Button, Input, Card, CardContent, CardHeader } from '../ui';
import type { ContestItem } from '../../types/election';

interface ContestListCardProps {
  contests: ContestItem[];
  electionId: string;
  isLocked: boolean;
}

export function ContestListCard({ contests, electionId, isLocked }: ContestListCardProps) {
  const [editing, setEditing] = useState(false);
  const client = useQueryClient();
  const add = useMutation({
    mutationFn: (input: Record<string, FormDataEntryValue>) => apiFetch(`/api/v1/elections/${electionId}/contests`, {
      method: 'POST', body: JSON.stringify(input),
    }),
    onSuccess: () => {
      setEditing(false);
      void client.invalidateQueries({ queryKey: ['elections'] });
    },
  });
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    add.mutate(Object.fromEntries(new FormData(event.currentTarget)));
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100">
        <div>
          <h3 className="text-base font-bold text-navy-900">
            Các hạng mục bầu cử (Contests)
          </h3>
          <p className="text-xs text-slate-500">
            Tham số số ghế và số lựa chọn tối đa trên mỗi lá phiếu.
          </p>
        </div>
        {!isLocked && <Button size="sm" onClick={() => setEditing(!editing)}>{editing ? 'Hủy' : 'Thêm hạng mục'}</Button>}
        {isLocked && (
          <span className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
            Đã khóa chỉnh sửa
          </span>
        )}
      </CardHeader>
      <CardContent className="pt-4">
        {editing && !isLocked && (
          <form className="mb-4 grid gap-3 sm:grid-cols-3" onSubmit={submit}>
            <label className="sm:col-span-3">Tên hạng mục<Input name="title" required minLength={3} maxLength={255} /></label>
            <label>Số ghế<Input name="seats" type="number" required min={1} max={100} defaultValue={1} /></label>
            <label>Chọn tối thiểu<Input name="minSelections" type="number" required min={0} defaultValue={0} /></label>
            <label>Chọn tối đa<Input name="maxSelections" type="number" required min={1} defaultValue={1} /></label>
            {add.error && <p role="alert" className="text-red-700 sm:col-span-3">{add.error.message}</p>}
            <Button type="submit" disabled={add.isPending}>Lưu hạng mục</Button>
          </form>
        )}
        {contests.length === 0 ? (
          <p className="py-4 text-center text-sm text-slate-500">
            Chưa có hạng mục nào được cấu hình cho cuộc bầu cử này.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {contests.map((c) => (
              <div
                key={c.id}
                className="flex flex-col justify-between gap-2 py-3 sm:flex-row sm:items-center"
              >
                <div>
                  <p className="text-sm font-semibold text-navy-900">
                    {c.displayOrder}. {c.title}
                  </p>
                  <p className="text-xs text-slate-500">
                    Số ghế: {c.seats} · Chọn tối thiểu {c.minSelections}, tối đa{' '}
                    {c.maxSelections}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
