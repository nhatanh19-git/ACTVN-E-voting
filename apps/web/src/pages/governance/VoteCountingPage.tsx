import { useState } from 'react';
import { PortalShellLayout } from '../../layouts/PortalShellLayout';
import { Button, Card, CardContent, ConfirmActionModal, HashDisplay, StateWrapper } from '../../components/ui';
import { useAuth } from '../../hooks/useAuth';
import { useElectionsQuery } from '../../hooks/useElections';
import { useTallyReconciliationQuery, useWorkflowApprovalMutation } from '../../hooks/useGovernance';
import { approvalLabels } from '../../services/governance.service';

export function VoteCountingPage({ role }: { role: 'COMMITTEE' | 'SUPERVISOR' }) {
  const { user } = useAuth();
  const electionsQuery = useElectionsQuery();
  const elections = (electionsQuery.data ?? []).filter((e) =>
    ['CLOSED', 'PENDING_PUBLISH', 'PUBLISHED'].includes(e.state),
  );
  const [selection, setSelection] = useState('');
  const election = elections.find((e) => e.id === selection) ?? elections[0];
  const electionId = election?.id ?? '';
  const rec = useTallyReconciliationQuery(electionId);
  const request = useWorkflowApprovalMutation(electionId);
  const [confirm, setConfirm] = useState(false);
  const data = rec.data;
  const action = data?.state === 'PENDING_PUBLISH' ? 'PUBLISH' : 'TALLY_START';

  return (
    <PortalShellLayout role={role} userName={user?.fullName ?? 'Cán bộ'} pageTitle="Đối soát và kiểm đếm phiếu">
      {elections.length > 0 && (
        <label className="mb-4 block text-sm font-semibold">
          Cuộc bầu cử
          <select className="ml-3 rounded border p-2" value={electionId} onChange={(event) => setSelection(event.target.value)}>
            {elections.map((e) => <option key={e.id} value={e.id}>{e.code} · {e.title}</option>)}
          </select>
        </label>
      )}
      <StateWrapper
        isLoading={electionsQuery.isLoading || rec.isLoading}
        error={electionsQuery.error?.message ?? rec.error?.message}
        isEmpty={!data}
        emptyTitle="Chưa có cuộc bầu cử đã đóng"
      >
        {data && (
          <Card>
            <CardContent className="space-y-4 p-5">
              <p>Chứng thực đã cấp <strong>{data.credentialsIssued}</strong></p>
              <p>Phiếu đã nhận <strong>{data.ballotsCast}</strong></p>
              <p>Chênh lệch <strong>{data.credentialsIssued - data.ballotsCast}</strong></p>
              <HashDisplay label="Gốc Merkle của hòm phiếu" hash={data.merkleRoot} />
              {data.ballotsCast > data.credentialsIssued && <p role="alert" className="text-red-700">Đối soát R1 thất bại.</p>}
              {data.pendingApproval && <p>Đang chờ duyệt yêu cầu {approvalLabels[data.pendingApproval].toLowerCase()}. Giám sát viên xử lý trong mục Phê duyệt.</p>}
              {data.state === 'PENDING_PUBLISH' && <p>Đã kiểm đếm. Xem bản sơ bộ trong mục Kết quả.</p>}
              {data.state === 'PUBLISHED' && <p>Đã công bố kết quả.</p>}
              {role === 'COMMITTEE' && data.state !== 'PUBLISHED' && !data.pendingApproval && (
                <Button disabled={data.ballotsCast > data.credentialsIssued || request.isPending} onClick={() => setConfirm(true)}>
                  Đề nghị {approvalLabels[action].toLowerCase()}
                </Button>
              )}
            </CardContent>
          </Card>
        )}
      </StateWrapper>
      <ConfirmActionModal
        open={confirm}
        title={`Đề nghị ${approvalLabels[action].toLowerCase()}`}
        description="Giám sát viên sẽ xem số liệu đối soát và quyết định phê duyệt."
        isSubmitting={request.isPending}
        onConfirm={async () => { await request.mutateAsync(action); setConfirm(false); }}
        onCancel={() => setConfirm(false)}
      />
    </PortalShellLayout>
  );
}
