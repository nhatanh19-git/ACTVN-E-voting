import type { ReactNode } from 'react';

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon?: ReactNode;
  accent?: 'navy' | 'gold' | 'success';
}

export function StatCard({
  title,
  value,
  subtitle,
  icon,
  accent = 'navy',
}: StatCardProps) {
  const borderClass =
    accent === 'gold'
      ? 'border-l-4 border-l-gold-500'
      : accent === 'success'
        ? 'border-l-4 border-l-teal-700'
        : 'border-l-4 border-l-navy-700';

  return (
    <div
      className={`rounded-xl border border-slate-200 bg-white p-5 shadow-sm ${borderClass}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {title}
          </p>
          <p className="mt-2 text-2xl font-bold text-navy-900">{value}</p>
          {subtitle && (
            <p className="mt-1 text-xs text-slate-500">{subtitle}</p>
          )}
        </div>
        {icon && (
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-navy-100 text-navy-700">
            {icon}
          </div>
        )}
      </div>
    </div>
  );
}
