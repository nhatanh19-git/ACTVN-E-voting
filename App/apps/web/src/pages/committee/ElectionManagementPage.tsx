import { useEffect, useState, type FormEvent } from 'react';
import { Lock, Play, Plus, Save, Square } from 'lucide-react';
import { PortalShellLayout } from '../../layouts/PortalShellLayout';
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  ConfirmActionModal,
  HashDisplay,
  Input,
  StateWrapper,
  StatusBadge,
} from '../../components/ui';
import { ContestListCard } from '../../components/elections/ContestListCard';
import { CreateElectionModal } from '../../components/elections/CreateElectionModal';
import { ElectionLifecycleStepper } from '../../components/elections/ElectionLifecycleStepper';
import { useAuth } from '../../hooks/useAuth';
import {
  useCreateElectionMutation,
  useElectionsQuery,
  useRequestLockConfigMutation,
  useTransitionElectionMutation,
  useUpdateElectionConfigMutation,
} from '../../hooks/useElections';
import { toLocalDateTimeInput } from '../../lib/utils';
import type { DisclosureLevel } from '../../types/election';

type PendingAction = 'LOCK' | 'OPEN' | 'CLOSE' | null;

export function ElectionManagementPage() {
  const { user } = useAuth();
  const electionsQuery = useElectionsQuery();
  const createMutation = useCreateElectionMutation();
  const updateMutation = useUpdateElectionConfigMutation();
  const lockMutation = useRequestLockConfigMutation();
  const transitionMutation = useTransitionElectionMutation();

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState<PendingAction>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const elections = electionsQuery.data ?? [];
  const activeElection =
    elections.find((e) => e.id === selectedId) ?? elections[0] ?? null;

  // Form state đồng bộ với cuộc bầu cử đang chọn
  const [title, setTitle] = useState('');
  const [openAt, setOpenAt] = useState('');
  const [closeAt, setCloseAt] = useState('');
  const [disclosureLevel, setDisclosureLevel] = useState<DisclosureLevel>('M1');
  const [minGroupSizeK, setMinGroupSizeK] = useState(5);

  useEffect(() => {
    if (!activeElection) return;
    setSelectedId(activeElection.id);
    setTitle(activeElection.title);
    setOpenAt(toLocalDateTimeInput(new Date(activeElection.openAt)));
    setCloseAt(toLocalDateTimeInput(new Date(activeElection.closeAt)));
    setDisclosureLevel(activeElection.disclosureLevel);
    setMinGroupSizeK(activeElection.minGroupSizeK);
  }, [activeElection]);

  const isDraft = activeElection?.state === 'DRAFT';

  const handleSaveConfig = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeElection || !isDraft) return;
    setSuccessMsg(null);
    try {
      await updateMutation.mutateAsync({
      id: activeElection.id,
      title,
      openAt: new Date(openAt).toISOString(),
      closeAt: new Date(closeAt).toISOString(),
      disclosureLevel,
      minGroupSizeK,
      version: activeElection.version,
      });
      setSuccessMsg('Đã lưu cấu hình bản nháp thành công.');
    } catch {
      // Biểu mẫu hiển thị lỗi từ API.
    }
  };

  const handleConfirmAction = async () => {
    if (!activeElection || !pendingAction) return;
    setSuccessMsg(null);
    if (pendingAction === 'LOCK') {
      await lockMutation.mutateAsync(activeElection.id);
      setSuccessMsg(
        'Đã chốt bản chụp cấu hình và gửi yêu cầu phê duyệt khóa (LOCK_CONFIG).',
      );
    } else if (pendingAction === 'OPEN') {
      await transitionMutation.mutateAsync({
        electionId: activeElection.id,
        targetState: 'OPEN',
      });
      setSuccessMsg('Cuộc bầu cử đã chuyển sang trạng thái Đang mở bỏ phiếu.');
    } else if (pendingAction === 'CLOSE') {
      await transitionMutation.mutateAsync({
        electionId: activeElection.id,
        targetState: 'CLOSED',
      });
      setSuccessMsg('Đã đóng hòm phiếu. Có thể tiến hành đối soát trước kiểm đếm.');
    }
    setPendingAction(null);
  };

  return (
    <PortalShellLayout
      role="COMMITTEE"
      userName={user?.fullName ?? 'Ban tổ chức'}
      pageTitle="Quản lý cuộc bầu cử"
      actions={
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" />
          Tạo cuộc bầu cử mới
        </Button>
      }
    >
      <StateWrapper
        isLoading={electionsQuery.isLoading}
        error={
          electionsQuery.error instanceof Error
            ? electionsQuery.error.message
            : null
        }
        isEmpty={elections.length === 0}
        emptyTitle="Chưa có cuộc bầu cử nào"
        emptyDescription="Hãy tạo cuộc bầu cử đầu tiên để cấu hình quy chế, ứng viên và danh sách cử tri."
        emptyAction={
          <Button onClick={() => setCreateOpen(true)}>
            + Tạo cuộc bầu cử mới
          </Button>
        }
        onRetry={() => void electionsQuery.refetch()}
        successMessage={successMsg}
      >
        {activeElection && (
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Cột trái: Danh sách cuộc bầu cử */}
            <div className="space-y-2 lg:col-span-4">
              {elections.map((el) => {
                const isSelected = el.id === activeElection.id;
                return (
                  <button
                    key={el.id}
                    type="button"
                    onClick={() => {
                      setSuccessMsg(null);
                      setSelectedId(el.id);
                    }}
                    className={`w-full rounded-xl border p-4 text-left transition ${
                      isSelected
                        ? 'border-navy-700 bg-navy-50 ring-2 ring-navy-700/15'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs text-slate-500">
                        {el.code}
                      </span>
                      <StatusBadge state={el.state} />
                    </div>
                    <p className="mt-1.5 text-sm font-semibold text-navy-900">
                      {el.title}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Cột phải: Chi tiết & Vòng đời */}
            <div className="space-y-5 lg:col-span-8">
              <ElectionLifecycleStepper state={activeElection.state} />

              <Card>
                <CardHeader className="flex flex-col justify-between gap-3 border-b border-slate-100 sm:flex-row sm:items-center">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs text-slate-500">
                        {activeElection.code} · v{activeElection.version}
                      </span>
                      <StatusBadge state={activeElection.state} />
                    </div>
                    <h2 className="mt-1 text-base font-bold text-navy-900">
                      Thông số quy chế cuộc bầu cử
                    </h2>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {activeElection.state === 'DRAFT' && (
                      <Button
                        variant="gold"
                        size="sm"
                        onClick={() => setPendingAction('LOCK')}
                      >
                        <Lock className="h-4 w-4" />
                        Đề nghị khóa cấu hình
                      </Button>
                    )}
                    {activeElection.state === 'LOCKED' && (
                      <Button
                        size="sm"
                        onClick={() => setPendingAction('OPEN')}
                      >
                        <Play className="h-4 w-4" />
                        Mở bỏ phiếu
                      </Button>
                    )}
                    {activeElection.state === 'OPEN' && (
                      <Button
                        variant="destructive"
                        size="sm"
                        onClick={() => setPendingAction('CLOSE')}
                      >
                        <Square className="h-4 w-4" />
                        Đóng bỏ phiếu
                      </Button>
                    )}
                  </div>
                </CardHeader>

                <CardContent className="pt-5">
                  {activeElection.configHash && (
                    <div className="mb-4">
                      <HashDisplay
                        label="Mã băm bản chụp cấu hình"
                        hash={activeElection.configHash}
                      />
                    </div>
                  )}

                  <form onSubmit={handleSaveConfig} className="space-y-4">
                    {updateMutation.error && <p role="alert" className="text-red-700">{updateMutation.error.message}</p>}
                    <div>
                      <label className="block text-xs font-semibold text-slate-700">
                        Tên cuộc bầu cử
                      </label>
                      <Input
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        disabled={!isDraft}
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
                          disabled={!isDraft}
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
                          disabled={!isDraft}
                          className="mt-1"
                        />
                      </div>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700">
                          Mức công bố kết quả
                        </label>
                        <select
                          value={disclosureLevel}
                          onChange={(e) =>
                            setDisclosureLevel(e.target.value as DisclosureLevel)
                          }
                          disabled={!isDraft}
                          className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm disabled:bg-slate-50"
                        >
                          <option value="M0">M0 — Chỉ tổng toàn cuộc</option>
                          <option value="M1">M1 — Tham số lưu trữ</option>
                          <option value="M2">M2 — Tham số lưu trữ</option>
                          <option value="M3">M3 — Tham số lưu trữ</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700">
                          Ngưỡng nhóm nhỏ tối thiểu (k)
                        </label>
                        <Input
                          type="number"
                          min={3}
                          max={50}
                          value={minGroupSizeK}
                          onChange={(e) =>
                            setMinGroupSizeK(Number(e.target.value))
                          }
                          disabled={!isDraft}
                          className="mt-1"
                        />
                      </div>
                    </div>

                    {isDraft && (
                      <div className="flex justify-end pt-2">
                        <Button
                          type="submit"
                          disabled={updateMutation.isPending}
                        >
                          <Save className="h-4 w-4" />
                          {updateMutation.isPending
                            ? 'Đang lưu...'
                            : 'Lưu thay đổi'}
                        </Button>
                      </div>
                    )}
                  </form>
                </CardContent>
              </Card>

              <ContestListCard
                key={activeElection.id}
                electionId={activeElection.id}
                contests={activeElection.contests}
                isLocked={!isDraft}
              />
            </div>
          </div>
        )}
      </StateWrapper>

      <CreateElectionModal
        open={createOpen}
        isSubmitting={createMutation.isPending}
        errorMessage={
          createMutation.error instanceof Error
            ? createMutation.error.message
            : null
        }
        onClose={() => setCreateOpen(false)}
        onSubmit={async (input) => {
          try {
            const created = await createMutation.mutateAsync(input);
            setCreateOpen(false);
            setSelectedId(created.id);
            setSuccessMsg(`Đã tạo bản nháp "${created.title}".`);
          } catch {
            // Hộp thoại hiển thị lỗi từ API.
          }
        }}
      />

      <ConfirmActionModal
        open={pendingAction !== null}
        variant={pendingAction === 'CLOSE' ? 'danger' : 'primary'}
        title={
          pendingAction === 'LOCK'
            ? 'Xác nhận đề nghị khóa cấu hình'
            : pendingAction === 'OPEN'
              ? 'Xác nhận mở bỏ phiếu'
              : 'Xác nhận đóng hòm phiếu'
        }
        description={
          pendingAction === 'LOCK'
            ? 'Sau khi khóa cấu hình, thông số quy chế, danh sách ứng viên và cử tri sẽ được chụp mã băm và không thể chỉnh sửa tự do.'
            : pendingAction === 'OPEN'
              ? 'Sinh viên trong danh sách hợp lệ sẽ bắt đầu nhận credential và nộp phiếu.'
              : 'Đóng hòm phiếu sẽ ngừng tiếp nhận mọi lá phiếu mới và chốt gốc Merkle.'
        }
        isSubmitting={
          lockMutation.isPending || transitionMutation.isPending
        }
        onConfirm={handleConfirmAction}
        onCancel={() => setPendingAction(null)}
      />
    </PortalShellLayout>
  );
}
