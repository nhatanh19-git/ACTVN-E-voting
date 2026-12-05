import { Check } from 'lucide-react';
import type { ElectionState } from '../../types/ui';

const LIFECYCLE_STEPS: { state: ElectionState; label: string }[] = [
  { state: 'DRAFT', label: 'Bản nháp' },
  { state: 'LOCKED', label: 'Đã khóa' },
  { state: 'OPEN', label: 'Đang mở' },
  { state: 'CLOSED', label: 'Đã đóng' },
  { state: 'TALLYING', label: 'Kiểm đếm' },
  { state: 'PUBLISHED', label: 'Công bố' },
];

const STATE_RANK: Record<ElectionState, number> = {
  DRAFT: 0,
  LOCKED: 1,
  OPEN: 2,
  CLOSED: 3,
  TALLYING: 4,
  PENDING_PUBLISH: 4,
  PUBLISHED: 5,
  ARCHIVED: 5,
  CANCELLED: -1,
};

export function ElectionLifecycleStepper({ state }: { state: ElectionState }) {
  const currentRank = STATE_RANK[state];

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white p-4">
      <ol className="flex min-w-[540px] items-center justify-between gap-2">
        {LIFECYCLE_STEPS.map((step, index) => {
          const isCompleted = currentRank > index;
          const isCurrent = currentRank === index;

          return (
            <li key={step.state} className="flex flex-1 items-center gap-2">
              <div className="flex items-center gap-2">
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                    isCompleted
                      ? 'bg-teal-700 text-white'
                      : isCurrent
                        ? 'bg-navy-700 text-white ring-4 ring-navy-100'
                        : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {isCompleted ? <Check className="h-4 w-4" /> : index + 1}
                </span>
                <span
                  className={`whitespace-nowrap text-xs font-semibold ${
                    isCurrent
                      ? 'text-navy-900'
                      : isCompleted
                        ? 'text-teal-800'
                        : 'text-slate-400'
                  }`}
                >
                  {step.label}
                </span>
              </div>
              {index < LIFECYCLE_STEPS.length - 1 && (
                <div
                  className={`h-0.5 flex-1 ${
                    isCompleted ? 'bg-teal-600' : 'bg-slate-200'
                  }`}
                />
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
