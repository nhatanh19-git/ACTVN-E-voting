import { useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { Button, Input } from '../ui';
import type { CreateCandidateInput } from '../../types/candidateVoter';

interface CandidateFormModalProps {
  open: boolean;
  electionId: string;
  contestId: string;
  isSubmitting: boolean;
  errorMessage?: string;
  onClose: () => void;
  onSubmit: (input: CreateCandidateInput) => void;
}

export function CandidateFormModal({
  open,
  electionId,
  contestId,
  isSubmitting,
  errorMessage,
  onClose,
  onSubmit,
}: CandidateFormModalProps) {
  const [studentCode, setStudentCode] = useState('');
  const [fullName, setFullName] = useState('');
  const [unitName, setUnitName] = useState('');
  const [bioSummary, setBioSummary] = useState('');

  if (!open) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) return;
    onSubmit({
      electionId,
      contestId,
      studentCode,
      fullName,
      unitName,
      bioSummary,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-navy-900/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h2 className="text-lg font-bold text-navy-900">Thêm ứng viên mới</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
            aria-label="Đóng"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Mã sinh viên (nếu có hồ sơ)
            </label>
            <Input
              value={studentCode}
              onChange={(e) => setStudentCode(e.target.value)}
              placeholder="VD: AT180205"
              className="mt-1 font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Họ và tên ứng viên
            </label>
            <Input
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Nguyễn Văn A"
              required
              className="mt-1"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Đơn vị / Chi đoàn
            </label>
            <Input
              value={unitName}
              onChange={(e) => setUnitName(e.target.value)}
              placeholder="Chi đoàn AT18A"
              required
              className="mt-1"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Tóm tắt thành tích
            </label>
            <textarea
              rows={3}
              value={bioSummary}
              onChange={(e) => setBioSummary(e.target.value)}
              placeholder="Thông tin hiển thị cho cử tri xem trước khi bỏ phiếu..."
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/20"
            />
          </div>

          {errorMessage && <p role="alert" className="text-red-700">{errorMessage}</p>}
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Hủy
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Đang thêm...' : 'Thêm ứng viên'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
