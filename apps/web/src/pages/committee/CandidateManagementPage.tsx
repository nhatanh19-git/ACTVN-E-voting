import { useEffect, useState } from 'react';
import { Lock, Plus, Trash2 } from 'lucide-react';
import { PortalShellLayout } from '../../layouts/PortalShellLayout';
import {
  Button,
  Card,
  CardContent,
  ConfirmActionModal,
  StateWrapper,
  StatusBadge,
} from '../../components/ui';
import { CandidateFormModal } from '../../components/committee/CandidateFormModal';
import { useAuth } from '../../hooks/useAuth';
import { useElectionsQuery } from '../../hooks/useElections';
import {
  useAddCandidateMutation,
  useCandidatesQuery,
  useRemoveCandidateMutation,
} from '../../hooks/useCandidateVoter';
import type { CandidateItem } from '../../types/candidateVoter';

export function CandidateManagementPage() {
  const { user } = useAuth();
  const electionsQuery = useElectionsQuery();
  const elections = electionsQuery.data ?? [];

  const [electionId, setElectionId] = useState<string>('');
  const [contestId, setContestId] = useState<string>('');
  const [addOpen, setAddOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<CandidateItem | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const activeElection =
    elections.find((e) => e.id === electionId) ?? elections[0] ?? null;

  useEffect(() => {
    if (activeElection && !electionId) {
      setElectionId(activeElection.id);
    }
  }, [activeElection, electionId]);

  useEffect(() => {
    if (activeElection?.contests.length) {
      setContestId(activeElection.contests[0].id);
    } else {
      setContestId('');
    }
  }, [activeElection]);

  const candidatesQuery = useCandidatesQuery(activeElection?.id ?? null);
  const addMutation = useAddCandidateMutation();
  const removeMutation = useRemoveCandidateMutation(activeElection?.id ?? null);

  const isDraft = activeElection?.state === 'DRAFT';
  const filteredCandidates = (candidatesQuery.data ?? []).filter(
    (c) => !contestId || c.contestId === contestId,
  );

  return (
    <PortalShellLayout
      role="COMMITTEE"
      userName={user?.fullName ?? 'Ban tổ chức'}
      pageTitle="Quản lý ứng viên và hạng mục"
      actions={
        isDraft && contestId ? (
          <Button onClick={() => setAddOpen(true)}>
            <Plus className="h-4 w-4" />
            Thêm ứng viên
          </Button>
        ) : undefined
      }
    >
      <div className="mb-5 flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <label className="text-xs font-semibold uppercase text-slate-500">
            Cuộc bầu cử:
          </label>
          <select
            value={activeElection?.id ?? ''}
            onChange={(e) => {
              setSuccessMsg(null);
              setElectionId(e.target.value);
            }}
            className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-navy-900"
          >
            {elections.map((el) => (
              <option key={el.id} value={el.id}>
                {el.code} — {el.title}
              </option>
            ))}
          </select>
        </div>
        {activeElection && <StatusBadge state={activeElection.state} />}
      </div>

      {activeElection && !isDraft && (
        <div className="mb-5 flex items-center gap-2.5 rounded-xl border border-gold-200 bg-gold-100/70 px-4 py-3 text-sm text-navy-900">
          <Lock className="h-4 w-4 shrink-0 text-gold-600" />
          <span>
            Cấu hình cuộc bầu cử đã khóa. Danh sách ứng viên hiện ở chế độ chỉ
            đọc.
          </span>
        </div>
      )}

      {activeElection && activeElection.contests.length > 0 && (
        <div className="mb-4 flex flex-wrap gap-2">
          {activeElection.contests.map((ct) => (
            <button
              key={ct.id}
              type="button"
              onClick={() => setContestId(ct.id)}
              className={`min-h-[38px] rounded-lg px-3.5 py-1.5 text-sm font-medium transition ${
                contestId === ct.id
                  ? 'bg-navy-700 text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {ct.title}
            </button>
          ))}
        </div>
      )}

      <StateWrapper
        isLoading={electionsQuery.isLoading || candidatesQuery.isLoading}
        error={
          candidatesQuery.error instanceof Error
            ? candidatesQuery.error.message
            : null
        }
        isEmpty={filteredCandidates.length === 0}
        emptyTitle="Chưa có ứng viên trong hạng mục này"
        emptyDescription="Thêm ứng viên khi cuộc bầu cử đang ở trạng thái Bản nháp."
        emptyAction={
          isDraft && contestId ? (
            <Button onClick={() => setAddOpen(true)}>+ Thêm ứng viên</Button>
          ) : undefined
        }
        successMessage={successMsg}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          {filteredCandidates.map((cand) => (
            <Card key={cand.id}>
              <CardContent className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    {cand.studentCode && <span className="font-mono text-xs text-slate-500">{cand.studentCode}</span>}
                    <h3 className="mt-1 text-base font-bold text-navy-900">
                      {cand.fullName}
                    </h3>
                    <p className="text-xs font-medium text-navy-700">
                      {cand.unitName}
                    </p>
                  </div>
                  {isDraft && (
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(cand)}
                      className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-700"
                      aria-label={`Xóa ứng viên ${cand.fullName}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
                <p className="mt-3 text-sm text-slate-600">{cand.bioSummary}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </StateWrapper>

      {activeElection && contestId && addOpen && (
        <CandidateFormModal
          open={addOpen}
          electionId={activeElection.id}
          contestId={contestId}
          isSubmitting={addMutation.isPending}
          errorMessage={addMutation.error?.message}
          onClose={() => setAddOpen(false)}
          onSubmit={async (input) => {
            try {
              await addMutation.mutateAsync(input);
              setAddOpen(false);
              setSuccessMsg(`Đã thêm ứng viên "${input.fullName}".`);
            } catch {
              // Hộp thoại hiển thị lỗi từ API.
            }
          }}
        />
      )}

      <ConfirmActionModal
        open={deleteTarget !== null}
        variant="danger"
        title="Xóa ứng viên khỏi hạng mục"
        description={`Bạn có chắc chắn muốn xóa ứng viên "${deleteTarget?.fullName}"?`}
        confirmLabel="Xác nhận xóa"
        isSubmitting={removeMutation.isPending}
        onConfirm={async () => {
          if (!deleteTarget) return;
          await removeMutation.mutateAsync(deleteTarget.id);
          setSuccessMsg(`Đã xóa ứng viên "${deleteTarget.fullName}".`);
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </PortalShellLayout>
  );
}
