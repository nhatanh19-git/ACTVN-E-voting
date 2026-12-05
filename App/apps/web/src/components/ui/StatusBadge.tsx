import type { ElectionState } from '../../types/ui';

const STATE_CONFIG: Record<
  ElectionState,
  { label: string; className: string }
> = {
  DRAFT: {
    label: 'Bản nháp',
    className: 'bg-slate-100 text-slate-700 border-slate-200',
  },
  LOCKED: {
    label: 'Đã khóa cấu hình',
    className: 'bg-navy-100 text-navy-800 border-navy-200',
  },
  OPEN: {
    label: 'Đang mở bỏ phiếu',
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  CLOSED: {
    label: 'Đã đóng phiếu',
    className: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  TALLYING: {
    label: 'Đang kiểm đếm',
    className: 'bg-gold-100 text-gold-600 border-gold-200',
  },
  PENDING_PUBLISH: {
    label: 'Chờ công bố',
    className: 'bg-gold-100 text-gold-600 border-gold-200',
  },
  PUBLISHED: {
    label: 'Đã công bố',
    className: 'bg-teal-50 text-teal-800 border-teal-200',
  },
  ARCHIVED: {
    label: 'Đã lưu trữ',
    className: 'bg-slate-100 text-slate-600 border-slate-200',
  },
  CANCELLED: {
    label: 'Đã hủy',
    className: 'bg-red-50 text-red-700 border-red-200',
  },
};

export function StatusBadge({ state }: { state: ElectionState }) {
  const cfg = STATE_CONFIG[state];
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${cfg.className}`}
    >
      {cfg.label}
    </span>
  );
}
