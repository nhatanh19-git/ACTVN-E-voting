import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, CheckCircle2, Download, ShieldCheck } from 'lucide-react';
import { VoterBallotLayout } from '../layouts/VoterBallotLayout';
import {
  ConfirmActionModal,
  CryptoProgressOverlay,
  HashDisplay,
} from '../components/ui';

const DEMO_CANDIDATES = [
  { id: 'c1', name: 'Nguyễn Hoàng Nam', unit: 'Chi đoàn AT18A' },
  { id: 'c2', name: 'Trần Thu Hà', unit: 'Chi đoàn CT18B' },
  { id: 'c3', name: 'Phạm Đức Anh', unit: 'Chi đoàn DT18C' },
  { id: 'c4', name: 'Lê Thị Mai', unit: 'Chi đoàn AT19A' },
];

const MAX_SELECTIONS = 2;

export function VotingBallotPage() {
  const navigate = useNavigate();
  const [selected, setSelected] = useState<string[]>([]);
  const [step, setStep] = useState<'SELECT' | 'REVIEW'>('SELECT');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [cryptoStep, setCryptoStep] = useState<string | null>(null);

  const toggleCandidate = (id: string) => {
    setSelected((prev) => {
      if (prev.includes(id)) return prev.filter((item) => item !== id);
      if (prev.length >= MAX_SELECTIONS) return prev;
      return [...prev, id];
    });
  };

  const handleCastBallot = () => {
    setConfirmOpen(false);
    setCryptoStep('Đang tạo chứng thực ẩn danh (Blind Signature)...');
    setTimeout(() => {
      setCryptoStep('Đang mã hóa lá phiếu trên trình duyệt...');
      setTimeout(() => {
        setCryptoStep(null);
        navigate('/voter/receipt');
      }, 900);
    }, 900);
  };

  return (
    <VoterBallotLayout studentName="Lê Minh Tuấn" unitName="Lớp AT18A · ATTT">
      <div className="mb-6 rounded-xl border border-navy-200 bg-navy-50 p-4">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-navy-700">
          <ShieldCheck className="h-4 w-4 text-gold-600" />
          Bước {step === 'SELECT' ? '1 / 2: Chọn ứng viên' : '2 / 2: Xem lại & Nộp phiếu'}
        </div>
        <h1 className="mt-1 text-lg font-bold text-navy-900">
          Bầu cử Ban Chấp hành Đoàn Học viện Khóa XI
        </h1>
        <p className="mt-1 text-xs text-slate-600">
          Quy định: Chọn tối đa <strong>{MAX_SELECTIONS}</strong> ứng viên. Thứ tự
          hiển thị được xáo trộn ngẫu nhiên trên thiết bị của bạn.
        </p>
      </div>

      {step === 'SELECT' ? (
        <div className="space-y-3 pb-24">
          {DEMO_CANDIDATES.map((cand) => {
            const isPicked = selected.includes(cand.id);
            return (
              <button
                key={cand.id}
                type="button"
                onClick={() => toggleCandidate(cand.id)}
                className={`flex min-h-[68px] w-full items-center justify-between rounded-xl border p-4 text-left transition ${
                  isPicked
                    ? 'border-navy-700 bg-navy-50 ring-2 ring-navy-700/20'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div>
                  <p className="font-semibold text-navy-900">{cand.name}</p>
                  <p className="text-xs text-slate-500">{cand.unit}</p>
                </div>
                <div
                  className={`flex h-7 w-7 items-center justify-center rounded-full border ${
                    isPicked
                      ? 'border-navy-700 bg-navy-700 text-white'
                      : 'border-slate-300 bg-white'
                  }`}
                >
                  {isPicked && <Check className="h-4 w-4" />}
                </div>
              </button>
            );
          })}

          <div className="fixed bottom-14 left-0 right-0 z-20 border-t border-slate-200 bg-white p-3 sm:static sm:mt-6 sm:rounded-xl sm:border">
            <div className="mx-auto flex max-w-3xl items-center justify-between gap-3">
              <span className="text-sm font-medium text-slate-700">
                Đã chọn:{' '}
                <strong className="text-navy-900">
                  {selected.length} / {MAX_SELECTIONS}
                </strong>
              </span>
              <button
                type="button"
                onClick={() => setStep('REVIEW')}
                className="min-h-[44px] rounded-xl bg-navy-700 px-5 py-2 text-sm font-semibold text-white hover:bg-navy-800"
              >
                Xem lại phiếu
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="text-base font-bold text-navy-900">
            Xác nhận lựa chọn của bạn
          </h2>
          {selected.length === 0 ? (
            <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
              Bạn đang nộp <strong>phiếu trắng</strong> (không chọn ứng viên nào).
            </p>
          ) : (
            <ul className="mt-3 space-y-2">
              {DEMO_CANDIDATES.filter((c) => selected.includes(c.id)).map((c) => (
                <li
                  key={c.id}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-medium text-navy-900"
                >
                  {c.name} <span className="text-xs text-slate-500">({c.unit})</span>
                </li>
              ))}
            </ul>
          )}

          <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => setStep('SELECT')}
              className="min-h-[44px] rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Quay lại sửa
            </button>
            <button
              type="button"
              onClick={() => setConfirmOpen(true)}
              className="min-h-[44px] rounded-xl bg-navy-700 px-5 py-2 text-sm font-semibold text-white hover:bg-navy-800"
            >
              Nộp phiếu chính thức
            </button>
          </div>
        </div>
      )}

      <ConfirmActionModal
        open={confirmOpen}
        title="Xác nhận nộp lá phiếu"
        description="Sau khi nộp, lá phiếu của bạn sẽ được mã hóa và đưa vào hòm phiếu ẩn danh. Bạn không thể thay đổi hoặc rút lại lá phiếu này."
        confirmLabel="Xác nhận nộp phiếu"
        onConfirm={handleCastBallot}
        onCancel={() => setConfirmOpen(false)}
      />

      <CryptoProgressOverlay
        open={Boolean(cryptoStep)}
        stepText={cryptoStep ?? ''}
      />
    </VoterBallotLayout>
  );
}

export function VoteConfirmationPage() {
  const navigate = useNavigate();

  return (
    <VoterBallotLayout studentName="Lê Minh Tuấn" unitName="Lớp AT18A · ATTT">
      <div className="rounded-2xl border border-teal-200 bg-white p-6 text-center shadow-sm sm:p-8">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-teal-50 text-teal-700">
          <CheckCircle2 className="h-8 w-8" />
        </div>
        <h1 className="mt-4 text-xl font-bold text-navy-900">
          Đã ghi nhận lá phiếu thành công
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Lá phiếu mã hóa của bạn đã được lưu vào hòm phiếu. Hệ thống không lưu
          thông tin liên kết giữa tài khoản của bạn và nội dung lá phiếu.
        </p>

        <div className="mt-6 space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-left">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase text-slate-500">
              Mã biên nhận lá phiếu
            </span>
            <HashDisplay hash="8f4a9c21e0b74d5519a8c3e7f2014d99a1b2c3d4e5f60718293a4b5c6d7e8f90" />
          </div>
          <div className="flex justify-between text-xs text-slate-600">
            <span>Khoảng thời gian ghi nhận:</span>
            <span className="font-mono font-medium text-navy-900">
              21:00 – 21:15 · 01/12/2026
            </span>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
          <button
            type="button"
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-navy-800 hover:bg-slate-50"
          >
            <Download className="h-4 w-4" />
            Tải biên nhận (.json)
          </button>
          <button
            type="button"
            onClick={() => navigate('/voter')}
            className="min-h-[44px] rounded-xl bg-navy-700 px-5 py-2 text-sm font-semibold text-white hover:bg-navy-800"
          >
            Về trang chủ
          </button>
        </div>
      </div>
    </VoterBallotLayout>
  );
}
