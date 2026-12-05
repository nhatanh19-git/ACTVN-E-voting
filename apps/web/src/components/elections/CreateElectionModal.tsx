import { useState, type FormEvent } from 'react';
import { toLocalDateTimeInput } from '../../lib/utils';
import { X } from 'lucide-react';
import { Button, Input } from '../ui';
import type { CreateElectionInput, DisclosureLevel } from '../../types/election';

interface CreateElectionModalProps {
  open: boolean;
  isSubmitting: boolean;
  errorMessage?: string | null;
  onClose: () => void;
  onSubmit: (input: CreateElectionInput) => void;
}

export function CreateElectionModal({
  open,
  isSubmitting,
  errorMessage,
  onClose,
  onSubmit,
}: CreateElectionModalProps) {
  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const [electionType, setElectionType] = useState('BCH_DOAN');
  const [openAt, setOpenAt] = useState(() => toLocalDateTimeInput(new Date()));
  const [closeAt, setCloseAt] = useState(() => toLocalDateTimeInput(new Date(Date.now() + 60 * 60 * 1000)));
  const [disclosureLevel, setDisclosureLevel] = useState<DisclosureLevel>('M0');
  const [minGroupSizeK, setMinGroupSizeK] = useState(5);

  if (!open) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !title.trim()) return;
    onSubmit({
      code,
      title,
      electionType,
      openAt: new Date(openAt).toISOString(),
      closeAt: new Date(closeAt).toISOString(),
      disclosureLevel,
      minGroupSizeK,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-navy-900/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h2 className="text-lg font-bold text-navy-900">
            Tạo cuộc bầu cử mới
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
            aria-label="Đóng"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {errorMessage && (
          <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {errorMessage}
          </p>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Mã cuộc bầu cử
              </label>
              <Input
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="VD: LOP-AT19A-2026"
                required
                className="mt-1 font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Loại hình
              </label>
              <select
                value={electionType}
                onChange={(e) => setElectionType(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
              >
                <option value="BCH_DOAN">BCH Đoàn Học viện</option>
                <option value="BCH_HOI">BCH Hội Sinh viên</option>
                <option value="LOP_TRUONG">Ban Cán sự Lớp</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Tên cuộc bầu cử
            </label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Nhập tên chính thức của cuộc bầu cử"
              required
              className="mt-1"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Thời gian mở
              </label>
              <Input
                type="datetime-local"
                value={openAt}
                onChange={(e) => setOpenAt(e.target.value)}
                required
                className="mt-1"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Thời gian đóng
              </label>
              <Input
                type="datetime-local"
                value={closeAt}
                onChange={(e) => setCloseAt(e.target.value)}
                required
                className="mt-1"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Mức công bố (M0–M3)
              </label>
              <select
                value={disclosureLevel}
                onChange={(e) =>
                  setDisclosureLevel(e.target.value as DisclosureLevel)
                }
                className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
              >
                <option value="M0">M0 — Chỉ tổng toàn cuộc</option>
                <option value="M1">M1 — Tham số lưu trữ (lớp/khoa)</option>
                <option value="M2">M2 — CVR ẩn danh không kèm đơn vị</option>
                <option value="M3">M3 — Tham số lưu trữ</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Ngưỡng nhóm nhỏ (k)
              </label>
              <Input
                type="number"
                min={3}
                max={50}
                value={minGroupSizeK}
                onChange={(e) => setMinGroupSizeK(Number(e.target.value))}
                className="mt-1"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Hủy
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Đang tạo...' : 'Tạo bản nháp'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
