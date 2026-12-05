import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, EyeOff, LockKeyhole } from 'lucide-react';
import { AuthLayout } from '../layouts/AuthLayout';
import { Button, Input } from '../components/ui';
import { useAuth } from '../hooks/useAuth';
import type { UserRoleCode } from '../types/ui';

const ROLE_ROUTES: Record<UserRoleCode, string> = {
  VOTER: '/voter',
  COMMITTEE: '/committee',
  SUPERVISOR: '/supervisor',
  SYSTEM_ADMIN: '/admin',
};

export function LoginPage() {
  const navigate = useNavigate();
  const { login, isLoggingIn, loginError } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password.trim()) {
      setValidationError('Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu.');
      return;
    }
    setValidationError(null);
    try {
      const user = await login({ username, password });
      navigate(ROLE_ROUTES[user.role], { replace: true });
    } catch {
      // Lỗi đã được quản lý bởi TanStack Query trong useAuth
    }
  };

  const displayError = validationError ?? loginError;

  return (
    <AuthLayout>
      <div>
        <h2 className="text-xl font-bold text-navy-900">Đăng nhập hệ thống</h2>
        <p className="mt-1 text-sm text-slate-500">
          Sử dụng tài khoản Học viện được cấp để truy cập cổng bỏ phiếu.
        </p>
      </div>

      {displayError && (
        <div
          role="alert"
          className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
        >
          {displayError}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <div>
          <label className="block text-sm font-medium text-slate-700">
            Mã sinh viên / Tên đăng nhập
          </label>
          <Input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="Ví dụ: AT180101"
            disabled={isLoggingIn}
            className="mt-1.5"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700">
            Mật khẩu
          </label>
          <div className="relative mt-1.5">
            <Input
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              disabled={isLoggingIn}
              className="pr-10"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
              aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        <Button type="submit" disabled={isLoggingIn} className="w-full" size="lg">
          <LockKeyhole className="h-4 w-4 text-gold-500" />
          {isLoggingIn ? 'Đang xác thực...' : 'Đăng nhập'}
        </Button>
      </form>
    </AuthLayout>
  );
}
