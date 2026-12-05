import { useState } from 'react';
import { castFetch } from '../../lib/apiClient';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Download } from 'lucide-react';
import { VoterBallotLayout } from '../../layouts/VoterBallotLayout';
import {
  Button,
  Card,
  HashDisplay,
  StateWrapper,
} from '../../components/ui';
import { useAuth } from '../../hooks/useAuth';
import { useMyReceiptsQuery } from '../../hooks/useVoter';
import type { VoteReceipt } from '../../types/voter';

export function VoteConfirmationPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const receiptsQuery = useMyReceiptsQuery();

  const [status, setStatus] = useState<{ hash: string; text: string; error?: boolean }>();
  async function verify(receipt: VoteReceipt) {
    try {
      const { data } = await castFetch<{ data: { electionId: string } }>(`/cast/v1/receipts/${receipt.receiptHash}`);
      if (data.electionId !== receipt.electionId) throw new Error('Biên nhận thuộc cuộc bầu cử khác.');
      setStatus({ hash: receipt.receiptHash, text: 'Hòm phiếu đã xác nhận biên nhận này.' });
    } catch (failure) {
      setStatus({ hash: receipt.receiptHash, text: failure instanceof Error ? failure.message : 'Không kiểm tra được biên nhận.', error: true });
    }
  }
  const receipts = receiptsQuery.data ?? [];

  const handleDownloadReceipt = (receipt: VoteReceipt) => {
    const blob = new Blob([JSON.stringify(receipt, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bien-nhan-${receipt.electionCode}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <VoterBallotLayout
      studentName={user?.fullName ?? 'Sinh viên'}
      unitName={user?.unitName ?? ''}
    >
      <div className="mb-5">
        <h1 className="text-xl font-bold text-navy-900">Biên nhận bỏ phiếu</h1>
        <p className="mt-1 text-sm text-slate-500">
          Dùng mã băm biên nhận để kiểm chứng lá phiếu của bạn đã nằm trong hòm
          phiếu (không tiết lộ lựa chọn).
        </p>
      </div>

      <StateWrapper
        isLoading={receiptsQuery.isLoading}
        error={
          receiptsQuery.error instanceof Error
            ? receiptsQuery.error.message
            : null
        }
        isEmpty={receipts.length === 0}
        emptyTitle="Chưa có biên nhận nào"
        emptyDescription="Khi bạn hoàn tất bỏ phiếu, biên nhận điện tử sẽ được lưu tại đây."
        emptyAction={
          <Button onClick={() => navigate('/voter')}>
            Xem cuộc bầu cử của tôi
          </Button>
        }
      >
        <div className="space-y-4">
          {receipts.map((r) => (
            <Card key={`${r.electionId}-${r.receiptHash}`} className="p-6">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-teal-50 text-teal-700">
                  <CheckCircle2 className="h-6 w-6" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-mono text-xs text-slate-500">
                    {r.electionCode}
                  </p>
                  <h2 className="text-base font-bold text-navy-900">
                    {r.electionTitle}
                  </h2>
                </div>
              </div>

              <div className="mt-4 space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-500">
                    Mã băm lá phiếu
                  </span>
                  <HashDisplay hash={r.receiptHash} />
                </div>
                <div className="flex flex-wrap justify-between gap-2 text-xs text-slate-600">
                  <span>Khoảng thời gian ghi nhận:</span>
                  <span className="font-mono font-medium text-navy-900">
                    {r.receivedBucket}
                  </span>
                </div>
                <div className="flex flex-wrap justify-between gap-2 text-xs text-slate-600">
                  <span>Chữ ký hệ thống:</span>
                  <span className="font-mono text-slate-700">
                    {r.systemSignature}
                  </span>
                </div>
              </div>

              {status?.hash === r.receiptHash && <p role="status" className={status.error ? 'mt-3 text-red-700' : 'mt-3 text-teal-700'}>{status.text}</p>}
              <div className="mt-4 flex flex-wrap justify-end gap-2">
                <Button variant="outline" size="sm" onClick={() => void verify(r)}>Kiểm tra biên nhận</Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleDownloadReceipt(r)}
                >
                  <Download className="h-4 w-4" />
                  Tải biên nhận (.json)
                </Button>
              </div>
            </Card>
          ))}
        </div>
      </StateWrapper>
    </VoterBallotLayout>
  );
}
