import { useState } from 'react';
import { PortalShellLayout } from '../layouts/PortalShellLayout';
import { VoterBallotLayout } from '../layouts/VoterBallotLayout';
import {
  ConfirmActionModal,
  HashDisplay,
  StateWrapper,
  StatusBadge,
} from '../components/ui';
import type { UserRoleCode } from '../types/ui';

interface PortalModulePageProps {
  role: Exclude<UserRoleCode, 'VOTER'>;
  title: string;
  description: string;
  actionLabel?: string;
}

export function PortalModulePage({
  role,
  title,
  description,
  actionLabel,
}: PortalModulePageProps) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  return (
    <PortalShellLayout
      role={role}
      userName={role === 'SUPERVISOR' ? 'Giám sát viên' : role === 'SYSTEM_ADMIN' ? 'Admin' : 'Ban tổ chức'}
      pageTitle={title}
      actions={
        actionLabel ? (
          <button
            type="button"
            onClick={() => setConfirmOpen(true)}
            className="min-h-[42px] rounded-lg bg-navy-700 px-4 py-2 text-sm font-semibold text-white hover:bg-navy-800"
          >
            {actionLabel}
          </button>
        ) : undefined
      }
    >
      <StateWrapper successMessage={successMsg}>
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-navy-900">{title}</h2>
            <StatusBadge state="OPEN" />
          </div>
          <p className="mt-2 text-sm text-slate-600">{description}</p>
          <div className="mt-4">
            <HashDisplay
              label="Mã băm kiểm chứng"
              hash="3a7bd3e2360a3d29eea436fcfb7e44c735d117c42d1c1835420b6b9942dd4f1b"
            />
          </div>
        </div>
      </StateWrapper>

      <ConfirmActionModal
        open={confirmOpen}
        title={`Xác nhận: ${actionLabel ?? title}`}
        description="Thao tác này sẽ được ghi nhận vào nhật ký kiểm toán chuỗi băm và yêu cầu phê duyệt hai bên nếu thuộc bước trọng yếu."
        requireReason
        onConfirm={() => {
          setConfirmOpen(false);
          setSuccessMsg('Đã ghi nhận yêu cầu thành công (UI Demo).');
        }}
        onCancel={() => setConfirmOpen(false)}
      />
    </PortalShellLayout>
  );
}

export function StudentResultsPage() {
  return (
    <VoterBallotLayout studentName="Lê Minh Tuấn" unitName="Lớp AT18A · ATTT">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-lg font-bold text-navy-900">
            Kết quả bầu cử đã công bố
          </h1>
          <StatusBadge state="PUBLISHED" />
        </div>
        <p className="mt-1 text-xs text-slate-500">
          Bầu Ban Cán sự Lớp AT18A — Tỷ lệ tham gia: 48/52 (92.3%)
        </p>

        <div className="mt-5 space-y-3">
          <div className="rounded-xl border border-gold-200 bg-gold-100/40 p-4">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-navy-900">
                Nguyễn Văn Minh
              </span>
              <span className="rounded-full bg-gold-500 px-2.5 py-0.5 text-xs font-bold text-navy-900">
                TRÚNG CỬ
              </span>
            </div>
            <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
              <div className="h-full w-[68%] rounded-full bg-navy-700" />
            </div>
            <p className="mt-1 text-xs text-slate-600">33 phiếu (68.8%)</p>
          </div>

          <div className="rounded-xl border border-slate-200 p-4">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-navy-900">Trần Quốc Bảo</span>
              <span className="text-xs text-slate-500">Không trúng cử</span>
            </div>
            <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
              <div className="h-full w-[29%] rounded-full bg-slate-400" />
            </div>
            <p className="mt-1 text-xs text-slate-600">14 phiếu (29.2%)</p>
          </div>
        </div>
      </div>
    </VoterBallotLayout>
  );
}
