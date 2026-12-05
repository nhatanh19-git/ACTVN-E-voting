import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from './lib/queryClient';
import { AuthProvider } from './hooks/useAuth';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { LoginPage } from './pages/LoginPage';
import {
  AdminDashboardPage,
  CommitteeDashboardPage,
  SupervisorDashboardPage,
} from './pages/RoleDashboards';
import { StudentDashboardPage } from './pages/voter/StudentDashboardPage';
import { VotingBallotPage } from './pages/voter/VotingBallotPage';
import { VoteConfirmationPage } from './pages/voter/VoteConfirmationPage';
import { ElectionManagementPage } from './pages/committee/ElectionManagementPage';
import { CandidateManagementPage } from './pages/committee/CandidateManagementPage';
import { VoterManagementPage } from './pages/committee/VoterManagementPage';
import { ApprovalsQueuePage } from './pages/governance/ApprovalsQueuePage';
import { VoteCountingPage } from './pages/governance/VoteCountingPage';
import { ElectionResultsPage } from './pages/governance/ElectionResultsPage';
import { AuditLogsPage } from './pages/governance/AuditLogsPage';
import { AdminUsersPage } from './pages/admin/AdminUsersPage';
import { AdminSettingsPage } from './pages/admin/AdminSettingsPage';

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<Navigate to="/login" replace />} />
            <Route path="/login" element={<LoginPage />} />

            {/* Cổng Sinh viên */}
            <Route
              path="/voter"
              element={
                <ProtectedRoute allowedRoles={['VOTER']}>
                  <StudentDashboardPage />
                </ProtectedRoute>
              }
            />
            <Route path="/voter/ballot" element={<Navigate to="/voter" replace />} />
            <Route
              path="/voter/ballot/:electionId"
              element={
                <ProtectedRoute allowedRoles={['VOTER']}>
                  <VotingBallotPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/voter/receipt"
              element={
                <ProtectedRoute allowedRoles={['VOTER']}>
                  <VoteConfirmationPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/voter/results"
              element={
                <ProtectedRoute allowedRoles={['VOTER']}>
                  <ElectionResultsPage role="VOTER" />
                </ProtectedRoute>
              }
            />

            {/* Cổng Ban tổ chức */}
            <Route
              path="/committee"
              element={
                <ProtectedRoute allowedRoles={['COMMITTEE']}>
                  <CommitteeDashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/committee/elections"
              element={
                <ProtectedRoute allowedRoles={['COMMITTEE']}>
                  <ElectionManagementPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/committee/candidates"
              element={
                <ProtectedRoute allowedRoles={['COMMITTEE']}>
                  <CandidateManagementPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/committee/voters"
              element={
                <ProtectedRoute allowedRoles={['COMMITTEE']}>
                  <VoterManagementPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/committee/counting"
              element={
                <ProtectedRoute allowedRoles={['COMMITTEE']}>
                  <VoteCountingPage role="COMMITTEE" />
                </ProtectedRoute>
              }
            />
            <Route
              path="/committee/results"
              element={
                <ProtectedRoute allowedRoles={['COMMITTEE']}>
                  <ElectionResultsPage role="COMMITTEE" />
                </ProtectedRoute>
              }
            />
            <Route
              path="/committee/audit"
              element={
                <ProtectedRoute allowedRoles={['COMMITTEE']}>
                  <AuditLogsPage role="COMMITTEE" />
                </ProtectedRoute>
              }
            />

            {/* Cổng Giám sát */}
            <Route
              path="/supervisor"
              element={
                <ProtectedRoute allowedRoles={['SUPERVISOR']}>
                  <SupervisorDashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/supervisor/approvals"
              element={
                <ProtectedRoute allowedRoles={['SUPERVISOR']}>
                  <ApprovalsQueuePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/supervisor/counting"
              element={
                <ProtectedRoute allowedRoles={['SUPERVISOR']}>
                  <VoteCountingPage role="SUPERVISOR" />
                </ProtectedRoute>
              }
            />
            <Route
              path="/supervisor/results"
              element={
                <ProtectedRoute allowedRoles={['SUPERVISOR']}>
                  <ElectionResultsPage role="SUPERVISOR" />
                </ProtectedRoute>
              }
            />
            <Route
              path="/supervisor/audit"
              element={
                <ProtectedRoute allowedRoles={['SUPERVISOR']}>
                  <AuditLogsPage role="SUPERVISOR" />
                </ProtectedRoute>
              }
            />

            {/* Cổng Quản trị */}
            <Route
              path="/admin"
              element={
                <ProtectedRoute allowedRoles={['SYSTEM_ADMIN']}>
                  <AdminDashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/users"
              element={
                <ProtectedRoute allowedRoles={['SYSTEM_ADMIN']}>
                  <AdminUsersPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/settings"
              element={
                <ProtectedRoute allowedRoles={['SYSTEM_ADMIN']}>
                  <AdminSettingsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/audit"
              element={
                <ProtectedRoute allowedRoles={['SYSTEM_ADMIN']}>
                  <AuditLogsPage role="SYSTEM_ADMIN" />
                </ProtectedRoute>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
