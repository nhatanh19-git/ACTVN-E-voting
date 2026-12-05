import { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { PortalShellLayout } from '../../layouts/PortalShellLayout';
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  HashDisplay,
  StateWrapper,
} from '../../components/ui';
import { useElectionsQuery } from '../../hooks/useElections';
import { useAuth } from '../../hooks/useAuth';
import {
  useAuditLogsQuery,
  useVerifyAuditChainMutation,
} from '../../hooks/useGovernance';
import type { UserRoleCode } from '../../types/ui';

export function AuditLogsPage({
  role,
}: {
  role: Exclude<UserRoleCode, 'VOTER'>;
}) {
  const { user } = useAuth();
  const [eventType, setEventType] = useState('');
  const elections = useElectionsQuery().data ?? [];
  const [selection, setSelection] = useState('');
  const electionId = role === 'SYSTEM_ADMIN' ? undefined
    : elections.find((item) => item.id === selection)?.id ?? elections[0]?.id ?? '';
  const logsQuery = useAuditLogsQuery(eventType, electionId);
  const verifyMutation = useVerifyAuditChainMutation(electionId);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [verifyMsg, setVerifyMsg] = useState<string | null>(null);

  const logs = logsQuery.data ?? [];

  const handleVerify = async () => {
    setVerifyError(null);
    setVerifyMsg(null);
    try {
      const res = await verifyMutation.mutateAsync();
      if (res.valid) setVerifyMsg(`Chuỗi băm hợp lệ. Đã kiểm tra ${res.checkedRecords} bản ghi.`);
      else setVerifyError('Phát hiện bản ghi sai lệch trong chuỗi băm.');
    } catch (failure) {
      setVerifyError(failure instanceof Error ? failure.message : 'Không thể kiểm tra chuỗi băm.');
    }
  };

  return (
    <PortalShellLayout
      role={role}
      userName={user?.fullName ?? 'Cán bộ'}
      pageTitle="Nhật ký Kiểm toán Chuỗi băm"
      actions={
        <Button
          variant="gold"
          disabled={verifyMutation.isPending || electionId === ''}
          onClick={() => void handleVerify()}
        >
          <ShieldCheck className="h-4 w-4" />
          {verifyMutation.isPending
            ? 'Đang kiểm tra...'
            : 'Kiểm tra toàn vẹn chuỗi băm'}
        </Button>
      }
    >
      {role !== 'SYSTEM_ADMIN' && elections.length > 0 && (
        <label className="mb-4 block text-sm font-semibold">
          Cuộc bầu cử
          <select className="ml-3 rounded border p-2" value={electionId} onChange={(event) => {
            setSelection(event.target.value);
            setVerifyError(null);
            setVerifyMsg(null);
          }}>
            {elections.map((item) => <option key={item.id} value={item.id}>{item.code} · {item.title}</option>)}
          </select>
        </label>
      )}
      {verifyError && <p role="alert" className="mb-3 text-red-700">{verifyError}</p>}
      {verifyMsg && <p role="status" className="mb-3 text-teal-700">{verifyMsg}</p>}
      <StateWrapper
        isLoading={logsQuery.isLoading}
        error={
          logsQuery.error instanceof Error ? logsQuery.error.message : null
        }
        isEmpty={logs.length === 0}
        emptyTitle="Chưa có bản ghi nhật ký nào"
      >
        <Card>
          <CardHeader className="flex flex-col justify-between gap-3 border-b border-slate-100 sm:flex-row sm:items-center">
            <h2 className="text-base font-bold text-navy-900">
              Dòng thời gian sự kiện (Chỉ ghi thêm)
            </h2>
            <select
              value={eventType}
              onChange={(e) => setEventType(e.target.value)}
              className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 text-sm"
            >
              <option value="">Tất cả loại sự kiện</option>
              <option value="LOCK_CONFIG_APPROVED">Duyệt khóa cấu hình</option>
              <option value="TALLY_START_APPROVED">Duyệt kiểm đếm</option>
              <option value="PUBLISH_APPROVED">Duyệt công bố</option>
            </select>
          </CardHeader>
          <CardContent className="pt-4">
            <div className="space-y-3">
              {logs.map((log) => (
                <div
                  key={log.seq}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-navy-900 px-2 py-0.5 font-mono text-xs font-bold text-gold-500">
                        #{log.seq}
                      </span>
                      <span className="font-mono text-xs font-semibold text-navy-900">
                        {log.eventType}
                      </span>
                    </div>
                    <span className="text-xs text-slate-500">
                      {log.createdAt}
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-slate-700">
                    Chủ thể: <strong>{log.actorLabel}</strong> · Đối tượng:{' '}
                    {log.targetLabel}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <HashDisplay label="prev" hash={log.prevHash} />
                    <HashDisplay label="hash" hash={log.recordHash} />
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </StateWrapper>
    </PortalShellLayout>
  );
}
