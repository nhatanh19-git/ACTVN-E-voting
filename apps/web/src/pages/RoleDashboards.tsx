import { Link } from 'react-router-dom';
import { Clock, FileCheck2, Vote } from 'lucide-react';
import { PortalShellLayout } from '../layouts/PortalShellLayout';
import { StatCard, StateWrapper, StatusBadge } from '../components/ui';
import { useAuth } from '../hooks/useAuth';
import { useElectionsQuery } from '../hooks/useElections';
import { useApprovalsQuery } from '../hooks/useGovernance';
import { useAdminUsersQuery } from '../hooks/useAdmin';

export function AdminDashboardPage() {
  const { user } = useAuth();
  const elections = useElectionsQuery();
  const users = useAdminUsersQuery();
  return (
    <PortalShellLayout role="SYSTEM_ADMIN" userName={user?.fullName ?? ''} pageTitle="Tổng quan hệ thống">
      <StateWrapper isLoading={elections.isLoading || users.isLoading} error={elections.error?.message ?? users.error?.message}>
        <div className="grid gap-4 sm:grid-cols-2">
          <StatCard title="Tài khoản trong danh sách" value={users.data?.length ?? 0} icon={<FileCheck2 className="h-5 w-5" />} />
          <StatCard title="Cuộc bầu cử đang mở" value={elections.data?.filter((election) => election.state === 'OPEN').length ?? 0} icon={<Vote className="h-5 w-5" />} />
        </div>
      </StateWrapper>
    </PortalShellLayout>
  );
}

export function CommitteeDashboardPage() {
  const { user } = useAuth();
  const elections = useElectionsQuery();
  return (
    <PortalShellLayout role="COMMITTEE" userName={user?.fullName ?? ''} pageTitle="Tổng quan Ban tổ chức"
      actions={<Link className="rounded-lg bg-navy-700 px-4 py-3 text-sm font-semibold text-white hover:bg-navy-800" to="/committee/elections">Quản lý cuộc bầu cử</Link>}>
      <StateWrapper isLoading={elections.isLoading} error={elections.error?.message}
        isEmpty={!elections.data?.length} emptyTitle="Chưa có cuộc bầu cử được phân công">
        <section className="divide-y rounded-xl border bg-white px-5">
          {elections.data?.map((election) => (
            <div key={election.id} className="flex flex-wrap items-center justify-between gap-2 py-4">
              <div>
                <p className="text-xs text-slate-600">{election.code}</p>
                <h2 className="font-semibold">{election.title}</h2>
              </div>
              <StatusBadge state={election.state} />
            </div>
          ))}
        </section>
      </StateWrapper>
    </PortalShellLayout>
  );
}

export function SupervisorDashboardPage() {
  const { user } = useAuth();
  const approvals = useApprovalsQuery();
  const elections = useElectionsQuery();
  return (
    <PortalShellLayout role="SUPERVISOR" userName={user?.fullName ?? ''} pageTitle="Tổng quan Giám sát"
      actions={<Link className="rounded-lg bg-navy-700 px-4 py-3 text-sm font-semibold text-white hover:bg-navy-800" to="/supervisor/approvals">Xem hàng đợi phê duyệt</Link>}>
      <StateWrapper isLoading={elections.isLoading || approvals.isLoading} error={elections.error?.message ?? approvals.error?.message}>
        <div className="grid gap-4 sm:grid-cols-2">
          <StatCard title="Yêu cầu chờ duyệt" value={approvals.data?.filter((item) => item.status === 'PENDING').length ?? 0} icon={<Clock className="h-5 w-5" />} />
          <StatCard title="Cuộc bầu cử giám sát" value={elections.data?.length ?? 0} icon={<Vote className="h-5 w-5" />} />
        </div>
      </StateWrapper>
    </PortalShellLayout>
  );
}
