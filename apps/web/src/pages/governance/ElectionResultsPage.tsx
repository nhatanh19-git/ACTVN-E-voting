import { useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useElectionsQuery } from '../../hooks/useElections';
import { Award, Download } from 'lucide-react';
import { PortalShellLayout } from '../../layouts/PortalShellLayout';
import { VoterBallotLayout } from '../../layouts/VoterBallotLayout';
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  HashDisplay,
  StateWrapper,
  StatusBadge,
} from '../../components/ui';
import { useAuth } from '../../hooks/useAuth';
import { useElectionResultsQuery } from '../../hooks/useGovernance';
import type { UserRoleCode } from '../../types/ui';
import type { ElectionResultsData } from '../../types/governance';

function downloadResults(data: ElectionResultsData, preliminary: boolean) {
  const rows: (string | number)[][] = [
    ['Cuộc bầu cử', data.electionCode, data.electionTitle],
    ['Trạng thái', preliminary ? 'Sơ bộ' : 'Đã công bố'],
    ['Tham gia', data.turnoutText],
    ['Mã băm', data.resultHash],
    [],
    ['Hạng mục', 'Ứng viên / Thống kê', 'Đơn vị', 'Số phiếu', 'Tỷ lệ (%)', 'Kết quả'],
  ];
  const outcomes = {
    ELECTED: 'Trúng cử', NOT_ELECTED: 'Không trúng cử', NEEDS_DECISION: 'Đồng phiếu tại ranh giới trúng cử',
  };
  for (const contest of data.contests) {
    rows.push(
      [contest.contestTitle, 'Hợp lệ có lựa chọn', '', contest.validBallots],
      [contest.contestTitle, 'Trắng hoặc thiếu lựa chọn', '', contest.undervotes],
      [contest.contestTitle, 'Không hợp lệ', '', contest.overvotes],
    );
    for (const candidate of contest.candidates) {
      rows.push([contest.contestTitle, candidate.fullName, candidate.unitName,
        candidate.voteCount, candidate.percentage, outcomes[candidate.outcome]]);
    }
  }
  const csv = rows.map((row) => row.map((value) => {
    const text = String(value);
    const safe = typeof value === 'string' && /^[=+@\s-]/.test(text) ? "'" + text : text;
    return '"' + safe.replace(/"/g, '""') + '"';
  }).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `ket-qua-${data.electionCode}${preliminary ? '-so-bo' : ''}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function ElectionResultsPage({ role }: { role: UserRoleCode }) {
  const { user } = useAuth();
  const [params] = useSearchParams();
  const [selectedId, setSelectedId] = useState(params.get('election') ?? '');
  const electionsQuery = useElectionsQuery();
  const options = (electionsQuery.data ?? []).filter((el) =>
    el.state === 'PUBLISHED' || (role !== 'VOTER' && el.state === 'PENDING_PUBLISH'),
  );
  const election = options.find((el) => el.id === selectedId) ?? options[0];
  const resultsQuery = useElectionResultsQuery(election?.id ?? '', election?.state === 'PENDING_PUBLISH');
  const data = resultsQuery.data;

  const content: ReactNode = (
    <>
    {election && (
      <label className="mb-4 block text-sm font-semibold">
        Cuộc bầu cử
        <select className="ml-3 rounded border p-2" value={election.id} onChange={(event) => setSelectedId(event.target.value)}>
          {options.map((el) => <option key={el.id} value={el.id}>{el.code} · {el.title}</option>)}
        </select>
      </label>
    )}
    <StateWrapper
      isLoading={electionsQuery.isLoading || resultsQuery.isLoading}
      error={
        electionsQuery.error?.message ?? resultsQuery.error?.message
      }
      isEmpty={!data}
      emptyTitle="Chưa có kết quả bầu cử"
    >
      {data && (
        <div className="space-y-5">
          <Card>
            <CardHeader className="border-b border-slate-100">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-xs text-slate-500">
                  {data.electionCode}
                </span>
                <StatusBadge state={election?.state === 'PENDING_PUBLISH' ? 'PENDING_PUBLISH' : 'PUBLISHED'} />
              </div>
              <h2 className="mt-1 text-lg font-bold text-navy-900">
                {data.electionTitle}
              </h2>
              <p className="text-xs text-slate-500">
                Số liệu tham gia: <strong>{data.turnoutText}</strong>
              </p>
            </CardHeader>
            <CardContent className="flex flex-wrap items-center justify-between gap-3 pt-4">
              <HashDisplay label="Mã băm kết quả" hash={data.resultHash} />
              <Button variant="outline" onClick={() => downloadResults(data, election?.state === 'PENDING_PUBLISH')}>
                <Download className="h-4 w-4" /> Tải kết quả CSV
              </Button>
            </CardContent>
          </Card>

          {data.contests.map((ct) => (
            <Card key={ct.contestId}>
              <CardHeader className="border-b border-slate-100">
                <h3 className="text-base font-bold text-navy-900">
                  {ct.contestTitle}
                </h3>
                <p className="text-xs text-slate-500">
                  Hợp lệ có lựa chọn: {ct.validBallots} · Trắng hoặc thiếu lựa chọn: {ct.undervotes} · Không hợp lệ: {ct.overvotes}
                </p>
              </CardHeader>
              <CardContent className="space-y-3 pt-4">
                {ct.candidates.map((cand) => (
                  <div
                    key={cand.id}
                    className={`rounded-xl border p-4 ${
                      cand.outcome === 'ELECTED'
                        ? 'border-gold-200 bg-gold-100/40'
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-semibold text-navy-900">
                          {cand.fullName}
                        </span>
                        <span className="ml-2 text-xs text-slate-500">
                          ({cand.unitName})
                        </span>
                      </div>
                      {cand.outcome === 'NEEDS_DECISION' && (
                        <span className="text-sm font-semibold text-amber-800">Đồng phiếu tại ranh giới trúng cử</span>
                      )}
                      {cand.outcome === 'ELECTED' && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-gold-500 px-2.5 py-0.5 text-xs font-bold text-navy-900">
                          <Award className="h-3.5 w-3.5" />
                          TRÚNG CỬ
                        </span>
                      )}
                    </div>
                    <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
                      <div
                        className={`h-full rounded-full ${
                          cand.outcome === 'ELECTED'
                            ? 'bg-navy-700'
                            : 'bg-slate-400'
                        }`}
                        style={{ width: `${cand.percentage}%` }}
                      />
                    </div>
                    <p className="mt-1.5 text-xs text-slate-600">
                      <strong>{cand.voteCount}</strong> phiếu ({cand.percentage}%)
                    </p>
                  </div>
                ))}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </StateWrapper>
    </>
  );

  if (role === 'VOTER') {
    return (
      <VoterBallotLayout
        studentName={user?.fullName ?? 'Sinh viên'}
        unitName={user?.unitName ?? ''}
      >
        {content}
      </VoterBallotLayout>
    );
  }

  return (
    <PortalShellLayout
      role={role}
      userName={user?.fullName ?? 'Cán bộ'}
      pageTitle="Kết quả Bầu cử"
    >
      {content}
    </PortalShellLayout>
  );
}
