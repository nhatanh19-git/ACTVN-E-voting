import { useState, type ReactNode } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import {
  BarChart3,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  FileSearch,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  ShieldCheck,
  Users,
  Vote,
  X,
} from 'lucide-react';
import type { UserRoleCode } from '../types/ui';

interface NavItem {
  to: string;
  label: string;
  icon: ReactNode;
}

const ROLE_LABELS: Record<Exclude<UserRoleCode, 'VOTER'>, string> = {
  SYSTEM_ADMIN: 'Quản trị hệ thống',
  COMMITTEE: 'Ban tổ chức',
  SUPERVISOR: 'Giám sát viên',
};

const NAV_BY_ROLE: Record<Exclude<UserRoleCode, 'VOTER'>, NavItem[]> = {
  SYSTEM_ADMIN: [
    { to: '/admin', label: 'Tổng quan hệ thống', icon: <LayoutDashboard className="h-5 w-5" /> },
    { to: '/admin/users', label: 'Tài khoản & Vai trò', icon: <Users className="h-5 w-5" /> },
    { to: '/admin/settings', label: 'Cấu hình & Sao lưu', icon: <Settings className="h-5 w-5" /> },
    { to: '/admin/audit', label: 'Nhật ký kỹ thuật', icon: <FileSearch className="h-5 w-5" /> },
  ],
  COMMITTEE: [
    { to: '/committee', label: 'Tổng quan bầu cử', icon: <LayoutDashboard className="h-5 w-5" /> },
    { to: '/committee/elections', label: 'Quản lý cuộc bầu cử', icon: <Vote className="h-5 w-5" /> },
    { to: '/committee/candidates', label: 'Ứng viên & Hạng mục', icon: <ClipboardList className="h-5 w-5" /> },
    { to: '/committee/voters', label: 'Danh sách cử tri', icon: <Users className="h-5 w-5" /> },
    { to: '/committee/counting', label: 'Kiểm đếm phiếu', icon: <CheckSquare className="h-5 w-5" /> },
    { to: '/committee/results', label: 'Kết quả & Biên bản', icon: <BarChart3 className="h-5 w-5" /> },
    { to: '/committee/audit', label: 'Nhật ký kiểm toán', icon: <FileSearch className="h-5 w-5" /> },
  ],
  SUPERVISOR: [
    { to: '/supervisor', label: 'Tổng quan giám sát', icon: <LayoutDashboard className="h-5 w-5" /> },
    { to: '/supervisor/approvals', label: 'Hàng đợi phê duyệt', icon: <ShieldCheck className="h-5 w-5" /> },
    { to: '/supervisor/counting', label: 'Đối soát & Kiểm đếm', icon: <CheckSquare className="h-5 w-5" /> },
    { to: '/supervisor/results', label: 'Kết quả & Biên bản', icon: <BarChart3 className="h-5 w-5" /> },
    { to: '/supervisor/audit', label: 'Nhật ký kiểm toán', icon: <FileSearch className="h-5 w-5" /> },
  ],
};

interface PortalShellLayoutProps {
  role: Exclude<UserRoleCode, 'VOTER'>;
  userName: string;
  pageTitle: string;
  actions?: ReactNode;
  children: ReactNode;
}

export function PortalShellLayout({
  role,
  userName,
  pageTitle,
  actions,
  children,
}: PortalShellLayoutProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();
  const { logout } = useAuth();
  const navItems = NAV_BY_ROLE[role];

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const renderLinks = (isCollapsed: boolean) => (
    <nav className="flex-1 space-y-1 px-3 py-4" aria-label="Điều hướng cổng">
      {navItems.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.to === '/admin' || item.to === '/committee' || item.to === '/supervisor'}
          onClick={() => setMobileOpen(false)}
          className={({ isActive }) =>
            `flex min-h-[44px] items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition ${
              isActive
                ? 'border-l-4 border-l-gold-500 bg-navy-800 text-white'
                : 'text-navy-100 hover:bg-navy-800/60 hover:text-white'
            }`
          }
          title={isCollapsed ? item.label : undefined}
        >
          <span className="flex items-center gap-3">
            {item.icon}
            {!isCollapsed && <span>{item.label}</span>}
          </span>
        </NavLink>
      ))}
    </nav>
  );

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden flex-col bg-navy-900 text-white transition-all duration-200 lg:flex ${
          collapsed ? 'w-[76px]' : 'w-[260px]'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-navy-800 px-4">
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gold-500 text-sm font-bold text-navy-900">
              AC
            </div>
            {!collapsed && (
              <span className="truncate text-sm font-bold tracking-wide">
                ACTVN E-Voting
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            className="rounded-md p-1 text-navy-200 hover:bg-navy-800 hover:text-white"
            aria-label={collapsed ? 'Mở rộng sidebar' : 'Thu gọn sidebar'}
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </button>
        </div>

        {renderLinks(collapsed)}

        <div className="border-t border-navy-800 p-3">
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="flex min-h-[40px] w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-navy-200 hover:bg-navy-800 hover:text-white"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!collapsed && <span>Đăng xuất</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-navy-900/60"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 flex w-72 flex-col bg-navy-900 text-white">
            <div className="flex h-16 items-center justify-between border-b border-navy-800 px-4">
              <span className="text-sm font-bold">ACTVN E-Voting</span>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="rounded-md p-1.5 text-navy-200 hover:bg-navy-800"
                aria-label="Đóng menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {renderLinks(false)}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Mở menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="truncate text-base font-bold text-navy-900 sm:text-lg">
              {pageTitle}
            </h1>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden rounded-full border border-gold-200 bg-gold-100 px-3 py-1 text-xs font-semibold text-gold-600 sm:inline-flex">
              {ROLE_LABELS[role]}
            </span>
            <span className="text-sm font-medium text-slate-700">
              {userName}
            </span>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6">
          {actions && (
            <div className="mb-5 flex flex-wrap items-center justify-end gap-2">
              {actions}
            </div>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}
