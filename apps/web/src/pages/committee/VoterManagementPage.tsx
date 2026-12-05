import { useEffect, useState } from 'react';
import { Eye, Search, Users } from 'lucide-react';
import { PortalShellLayout } from '../../layouts/PortalShellLayout';
import {
  Card,
  CardContent,
  CardHeader,
  Input,
  StatCard,
  StateWrapper,
  StatusBadge,
} from '../../components/ui';
import { VoterImportDropzone } from '../../components/committee/VoterImportDropzone';
import { useAuth } from '../../hooks/useAuth';
import { useElectionsQuery } from '../../hooks/useElections';
import {
  useConfirmVoterImportMutation,
  useUnitSummaryQuery,
  useVotersQuery,
} from '../../hooks/useCandidateVoter';

export function VoterManagementPage() {
  const { user } = useAuth();
  const electionsQuery = useElectionsQuery();
  const elections = electionsQuery.data ?? [];

  const [electionId, setElectionId] = useState<string>('');
  const [search, setSearch] = useState('');
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const activeElection =
    elections.find((e) => e.id === electionId) ?? elections[0] ?? null;

  useEffect(() => {
    if (activeElection && !electionId) {
      setElectionId(activeElection.id);
    }
  }, [activeElection, electionId]);

  const votersQuery = useVotersQuery(activeElection?.id ?? null, search);
  const unitSummaryQuery = useUnitSummaryQuery(activeElection?.id ?? null);
  const importMutation = useConfirmVoterImportMutation(
    activeElection?.id ?? null,
  );

  const voters = votersQuery.data ?? [];
  const units = unitSummaryQuery.data ?? [];
  const isLocked = activeElection ? activeElection.state !== 'DRAFT' : true;

  return (
    <PortalShellLayout
      role="COMMITTEE"
      userName={user?.fullName ?? 'Ban tổ chức'}
      pageTitle="Quản lý Danh sách Cử tri"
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

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        {units.map((u) => (
          <StatCard
            key={u.unitName}
            title={u.unitName}
            value={`${u.eligibleCount} SV`}
            subtitle={`Đã cấp credential: ${u.credentialsIssued}`}
            icon={<Users className="h-5 w-5" />}
          />
        ))}
      </div>

      <div className="space-y-6">
        <VoterImportDropzone
          key={activeElection?.id}
          disabled={isLocked}
          isConfirming={importMutation.isPending}
          onConfirmImport={async (rows) => {
            const report = await importMutation.mutateAsync(rows);
            setSuccessMsg(`Đã nhập ${report.insertedCount} cử tri. ${report.errors.map((item) => item.studentCode + ' – ' + item.reason).join(' · ')}`);
          }}
        />

        <Card>
          <CardHeader className="flex flex-col justify-between gap-3 border-b border-slate-100 sm:flex-row sm:items-center">
            <div>
              <h3 className="text-base font-bold text-navy-900">
                Danh sách cử tri hợp lệ
              </h3>
              <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500">
                <Eye className="h-3.5 w-3.5 text-gold-600" />
                Họ tên cử tri được che bớt. Danh sách hiển thị tối đa 200 kết quả.
              </p>
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm mã SV hoặc lớp..."
                className="pl-9"
              />
            </div>
          </CardHeader>

          <CardContent className="pt-4">
            <StateWrapper
              isLoading={votersQuery.isLoading}
              error={
                votersQuery.error instanceof Error
                  ? votersQuery.error.message
                  : null
              }
              isEmpty={voters.length === 0}
              emptyTitle="Không tìm thấy cử tri"
              emptyDescription="Chưa có cử tri nào khớp với bộ lọc hiện tại."
              successMessage={successMsg}
            >
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-600">
                    <tr>
                      <th className="px-4 py-3">Mã SV</th>
                      <th className="px-4 py-3">Họ tên (đã che)</th>
                      <th className="px-4 py-3">Đơn vị</th>
                      <th className="px-4 py-3">Trạng thái Credential</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {voters.map((v) => (
                      <tr key={v.id}>
                        <td className="px-4 py-3 font-mono font-medium text-navy-900">
                          {v.studentCode}
                        </td>
                        <td className="px-4 py-3 text-slate-700">
                          {v.maskedName}
                        </td>
                        <td className="px-4 py-3 text-slate-600">
                          {v.unitSnapshot}
                        </td>
                        <td className="px-4 py-3">
                          {v.credentialIssued ? (
                            <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-medium text-teal-800">
                              Đã cấp credential
                            </span>
                          ) : (
                            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                              Chưa nhận
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </StateWrapper>
          </CardContent>
        </Card>
      </div>
    </PortalShellLayout>
  );
}
