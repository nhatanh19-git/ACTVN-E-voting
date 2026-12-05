import type { ReactNode } from 'react';
import { ShieldCheck } from 'lucide-react';

export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-slate-50 lg:grid lg:grid-cols-2">
      {/* Cột trái: Thông tin Học viện & Bảo mật (ẩn trên mobile) */}
      <div className="hidden flex-col justify-between bg-navy-900 p-12 text-white lg:flex">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gold-500 font-bold text-navy-900">
            AC
          </div>
          <div>
            <p className="text-base font-bold tracking-wide">ACTVN E-Voting</p>
            <p className="text-xs text-navy-200">
              Học viện Kỹ thuật Mật mã
            </p>
          </div>
        </div>

        <div className="max-w-md space-y-5">
          <span className="inline-flex items-center gap-2 rounded-full border border-gold-500/40 bg-gold-500/10 px-3 py-1 text-xs font-medium text-gold-200">
            <ShieldCheck className="h-4 w-4 text-gold-500" />
            Bỏ phiếu và kiểm đếm
          </span>
          <h1 className="text-3xl font-bold leading-snug">
            Hệ thống bỏ phiếu điện tử ACTVN
          </h1>
          <p className="text-sm leading-relaxed text-navy-200">
            Danh tính cử tri được tách biệt hoàn toàn khỏi nội dung lá phiếu
            trong môi trường trình diễn học thuật.
          </p>
        </div>

        <p className="text-xs text-navy-200/80">
          © 2026 Học viện Kỹ thuật Mật mã · Phiên bản giao diện 0.1
        </p>
      </div>

      {/* Cột phải: Form đăng nhập */}
      <div className="flex min-h-screen flex-col items-center justify-center p-6 sm:p-10">
        <div className="mb-8 flex items-center gap-3 lg:hidden">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-navy-900 font-bold text-gold-500">
            AC
          </div>
          <div>
            <p className="text-base font-bold text-navy-900">ACTVN E-Voting</p>
            <p className="text-xs text-slate-500">Học viện Kỹ thuật Mật mã</p>
          </div>
        </div>
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          {children}
        </div>
      </div>
    </div>
  );
}
