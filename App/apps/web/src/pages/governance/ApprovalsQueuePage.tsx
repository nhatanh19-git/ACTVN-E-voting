import { useState } from 'react';
import { Check, X } from 'lucide-react';
import { PortalShellLayout } from '../../layouts/PortalShellLayout';
import {
  Button,
  Card,
  CardContent,
  ConfirmActionModal,
  HashDisplay,
  StateWrapper,
} from '../../components/ui';
import { useAuth } from '../../hooks/useAuth';
import {
  useApprovalsQuery,
  useDecideApprovalMutation,
} from '../../hooks/useGovernance';
import { approvalLabels } from '../../services/governance.service';
import type { ApprovalRequestItem } from '../../types/governance';

export function ApprovalsQueuePage() {
  const { user } = useAuth();
  const approvalsQuery = useApprovalsQuery();
  const decideMutation = useDecideApprovalMutation();

  const [pendingDecision, setPendingDecision] = useState<{
    item: ApprovalRequestItem;
    decision: 'APPROVED' | 'REJECTED';
  } | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const items = approvalsQuery.data ?? [];

  return (
    <PortalShellLayout
      role="SUPERVISOR"
      userName={user?.fullName ?? 'Giám sát viên'}
      pageTitle="Hàng đợi Phê duyệt hai bên"
    >
      <StateWrapper
        isLoading={approvalsQuery.isLoading}
        error={
          approvalsQuery.error instanceof Error
            ? approvalsQuery.error.message
            : null
        }
        isEmpty={items.length === 0}
        emptyTitle="Không có yêu cầu phê duyệt nào"
        successMessage={successMsg}
      >
        <div className="space-y-4">
          {items.map((item) => (
            <Card key={item.id}>
              <CardContent className="p-5">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-navy-100 px-2.5 py-0.5 font-mono text-xs font-semibold text-navy-800">
                        {approvalLabels[item.approvalType]}
                      </span>
                      <span className="font-mono text-xs text-slate-500">
                        {item.electionCode}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          item.status === 'PENDING'
                            ? 'bg-gold-100 text-gold-600'
                            : item.status === 'APPROVED'
                              ? 'bg-teal-50 text-teal-800'
                              : 'bg-red-50 text-red-700'
                        }`}
                      >
                        {item.status === 'PENDING'
                          ? 'Chờ phê duyệt'
                          : item.status === 'APPROVED'
                            ? 'Đã phê duyệt'
                            : 'Đã từ chối'}
                      </span>
                    </div>

                    <h2 className="text-base font-bold text-navy-900">
                      {item.electionTitle}
                    </h2>
                    <p className="text-xs text-slate-600">
                      Đề nghị bởi: <strong>{item.requestedByName}</strong> ·{' '}
                      {item.requestedAt}
                    </p>
                    <HashDisplay label="Mã băm hồ sơ" hash={item.payloadHash} />
                    {item.reason && (
                      <p className="text-xs text-slate-600">
                        Ghi chú quyết định: {item.reason}
                      </p>
                    )}
                  </div>

                  {item.status === 'PENDING' && (
                    <div className="flex shrink-0 gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          setPendingDecision({ item, decision: 'REJECTED' })
                        }
                      >
                        <X className="h-4 w-4 text-red-700" />
                        Từ chối
                      </Button>
                      <Button
                        size="sm"
                        onClick={() =>
                          setPendingDecision({ item, decision: 'APPROVED' })
                        }
                      >
                        <Check className="h-4 w-4" />
                        Phê duyệt
                      </Button>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </StateWrapper>

      <ConfirmActionModal
        open={pendingDecision !== null}
        variant={pendingDecision?.decision === 'REJECTED' ? 'danger' : 'primary'}
        title={
          pendingDecision?.decision === 'APPROVED'
            ? `Phê duyệt ${approvalLabels[pendingDecision.item.approvalType]}`
            : `Từ chối ${pendingDecision ? approvalLabels[pendingDecision.item.approvalType] : ''}`
        }
        description={`Quyết định của bạn cho cuộc bầu cử "${pendingDecision?.item.electionTitle}" sẽ được ghi vào nhật ký kiểm toán chuỗi băm.`}
        requireReason
        isSubmitting={decideMutation.isPending}
        onConfirm={async (reason = '') => {
          if (!pendingDecision) return;
          await decideMutation.mutateAsync({
            electionId: pendingDecision.item.electionId,
            approvalId: pendingDecision.item.id,
            decision: pendingDecision.decision,
            reason,
          });
          setSuccessMsg(
            `Đã ${pendingDecision.decision === 'APPROVED' ? 'phê duyệt' : 'từ chối'} yêu cầu ${pendingDecision.item.approvalType}.`,
          );
          setPendingDecision(null);
        }}
        onCancel={() => setPendingDecision(null)}
      />
    </PortalShellLayout>
  );
}
