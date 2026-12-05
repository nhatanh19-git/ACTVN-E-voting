import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Clock } from 'lucide-react';
import { VoterBallotLayout } from '../../layouts/VoterBallotLayout';
import { Button, Card, StateWrapper, StatusBadge } from '../../components/ui';
import { useAuth } from '../../hooks/useAuth';
import { useMyElectionsQuery, useMyReceiptsQuery } from '../../hooks/useVoter';

type FilterTab = 'OPEN' | 'UPCOMING' | 'DONE';

export function StudentDashboardPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const electionsQuery = useMyElectionsQuery();
  const [tab, setTab] = useState<FilterTab>('OPEN');

  const receipts = useMyReceiptsQuery().data ?? [];
  const all = electionsQuery.data ?? [];
  const filtered = all.filter((el) => {
    if (tab === 'OPEN') return el.state === 'OPEN' && el.isWithinVotingWindow;
    if (tab === 'UPCOMING') return el.state === 'DRAFT' || el.state === 'LOCKED' ||
      (el.state === 'OPEN' && !el.isWithinVotingWindow);
    return (
      el.state === 'CLOSED' ||
      el.state === 'TALLYING' ||
      el.state === 'PENDING_PUBLISH' ||
      el.state === 'PUBLISHED' ||
      el.state === 'ARCHIVED'
    );
  });

  return (
    <VoterBallotLayout
      studentName={user?.fullName ?? 'Sinh viên'}
      unitName={user?.unitName ?? 'Học viện Kỹ thuật Mật mã'}
    >
      <div className="mb-5">
        <h1 className="text-xl font-bold text-navy-900 sm:text-2xl">
          Cuộc bầu cử của tôi
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Danh sách các cuộc bầu cử bạn đủ điều kiện tham gia.
        </p>
      </div>

      <div className="mb-5 flex gap-2 border-b border-slate-200 pb-3">
        {(
          [
            { key: 'OPEN', label: 'Đang diễn ra' },
            { key: 'UPCOMING', label: 'Sắp tới' },
            { key: 'DONE', label: 'Đã kết thúc' },
          ] as const
        ).map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key)}
            className={`min-h-[38px] rounded-lg px-3.5 py-1.5 text-sm font-medium transition ${
              tab === item.key
                ? 'bg-navy-700 text-white'
                : 'bg-white text-slate-600 hover:bg-slate-100'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <StateWrapper
        isLoading={electionsQuery.isLoading}
        error={
          electionsQuery.error instanceof Error
            ? electionsQuery.error.message
            : null
        }
        isEmpty={filtered.length === 0}
        emptyTitle="Không có cuộc bầu cử nào trong mục này"
        emptyDescription="Vui lòng chuyển sang tab khác để xem các cuộc bầu cử sắp tới hoặc đã công bố."
        onRetry={() => void electionsQuery.refetch()}
      >
        <div className="space-y-4">
          {filtered.map((el) => {
            const received = receipts.some((receipt) => receipt.electionId === el.id);
            const pending = user && sessionStorage.getItem(`actvn_pending:${user.id}:${el.id}`);
            return (
            <Card key={el.id} className="p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <StatusBadge state={el.state} />
                <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                  <Clock className="h-3.5 w-3.5" />
                  Đóng: {el.closeAt}
                </span>
              </div>

              <h2 className="mt-3 text-base font-bold text-navy-900 sm:text-lg">
                {el.title}
              </h2>
              <p className="mt-1 font-mono text-xs text-slate-500">{el.code}</p>

              <div className="mt-4 flex flex-wrap items-center gap-3">
                {el.state === 'OPEN' && el.isWithinVotingWindow && !received && (!el.credentialIssued || pending) && (
                  <Button
                    size="lg"
                    className="w-full sm:w-auto"
                    onClick={() => navigate(`/voter/ballot/${el.id}`)}
                  >
                    {pending ? 'Gửi lại phiếu' : 'Bỏ phiếu ngay'}
                  </Button>
                )}
                {received && (
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-teal-50 px-3 py-2 text-xs font-semibold text-teal-800">
                    <CheckCircle2 className="h-4 w-4" />
                    Đã hoàn tất bỏ phiếu
                  </span>
                )}
                {received && (
                  <Button
                    variant="outline"
                    onClick={() => navigate('/voter/receipt')}
                  >
                    Xem biên nhận
                  </Button>
                )}
                {el.credentialIssued && !received && <span>Đã cấp chứng thực</span>}
                {el.state === 'PUBLISHED' && (
                  <Button
                    variant="outline"
                    onClick={() => navigate(`/voter/results?election=${el.id}`)}
                  >
                    Xem kết quả
                  </Button>
                )}
              </div>
            </Card>
            );
          })}
        </div>
      </StateWrapper>
    </VoterBallotLayout>
  );
}
