import type { ReactNode } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { Award, Home, LogOut, Receipt } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';

interface VoterBallotLayoutProps {
  studentName: string;
  unitName: string;
  children: ReactNode;
}

export function VoterBallotLayout({
  studentName,
  unitName,
  children,
}: VoterBallotLayoutProps) {
  const navigate = useNavigate();
  const { logout } = useAuth();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 pb-16 sm:pb-0">
      <header className="sticky top-0 z-30 border-b border-navy-800 bg-navy-900 text-white">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gold-500 text-sm font-bold text-navy-900">
              AC
            </div>
            <div>
              <p className="text-sm font-bold leading-tight">ACTVN E-Voting</p>
              <p className="text-[11px] text-navy-200">Cổng Bỏ phiếu Sinh viên</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-xs font-semibold text-white">{studentName}</p>
              <p className="text-[11px] text-navy-200">{unitName}</p>
            </div>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-navy-700 bg-navy-800 px-3 py-1.5 text-xs font-medium text-navy-100 hover:bg-navy-700"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Thoát</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-6 sm:py-8">
        {children}
      </main>

      {/* Mobile Bottom Navigation */}
      <nav
        className="fixed bottom-0 left-0 right-0 z-30 grid grid-cols-3 border-t border-slate-200 bg-white sm:hidden"
        aria-label="Điều hướng sinh viên"
      >
        <NavLink
          to="/voter"
          end
          className={({ isActive }) =>
            `flex flex-col items-center justify-center py-2.5 text-[11px] font-medium ${
              isActive ? 'text-navy-700' : 'text-slate-500'
            }`
          }
        >
          <Home className="mb-0.5 h-5 w-5" />
          Cuộc bầu cử
        </NavLink>
        <NavLink
          to="/voter/receipt"
          className={({ isActive }) =>
            `flex flex-col items-center justify-center py-2.5 text-[11px] font-medium ${
              isActive ? 'text-navy-700' : 'text-slate-500'
            }`
          }
        >
          <Receipt className="mb-0.5 h-5 w-5" />
          Biên nhận
        </NavLink>
        <NavLink
          to="/voter/results"
          className={({ isActive }) =>
            `flex flex-col items-center justify-center py-2.5 text-[11px] font-medium ${
              isActive ? 'text-navy-700' : 'text-slate-500'
            }`
          }
        >
          <Award className="mb-0.5 h-5 w-5" />
          Kết quả
        </NavLink>
      </nav>
    </div>
  );
}
