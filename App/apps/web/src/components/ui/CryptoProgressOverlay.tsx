import { Lock, ShieldCheck } from 'lucide-react';

interface CryptoProgressOverlayProps {
  open: boolean;
  stepText: string;
}

export function CryptoProgressOverlay({
  open,
  stepText,
}: CryptoProgressOverlayProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-navy-900/75 p-4 backdrop-blur-sm"
      role="status"
      aria-live="polite"
    >
      <div className="w-full max-w-sm rounded-2xl border border-navy-200 bg-white p-6 text-center shadow-2xl">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-gold-100 text-gold-600">
          <Lock className="h-7 w-7 animate-pulse" />
        </div>
        <h3 className="mt-4 text-base font-semibold text-navy-900">
          Đang bảo vệ &amp; gửi lá phiếu
        </h3>
        <p className="mt-2 text-sm text-slate-600">{stepText}</p>
        <div className="mt-5 flex items-center justify-center gap-1.5 text-xs text-slate-500">
          <ShieldCheck className="h-4 w-4 text-teal-700" />
          <span>Mã hóa trực tiếp trên trình duyệt của bạn</span>
        </div>
      </div>
    </div>
  );
}
