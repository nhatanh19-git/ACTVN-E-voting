import { useState, type ChangeEvent } from 'react';
import { AlertCircle, CheckCircle2, UploadCloud } from 'lucide-react';
import { Button, Card, CardContent, CardHeader } from '../ui';
import { candidateVoterService } from '../../services/candidateVoter.service';
import type { VoterImportRow } from '../../types/candidateVoter';

interface VoterImportDropzoneProps {
  disabled: boolean;
  isConfirming: boolean;
  onConfirmImport: (rows: VoterImportRow[]) => Promise<void>;
}

export function VoterImportDropzone({
  disabled,
  isConfirming,
  onConfirmImport,
}: VoterImportDropzoneProps) {
  const [previewRows, setPreviewRows] = useState<VoterImportRow[] | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isParsing, setIsParsing] = useState(false);

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    setError(null);
    setPreviewRows(null);
    setFileName(file.name);
    setIsParsing(true);
    try {
      const rows = await candidateVoterService.previewImport(file);
      setPreviewRows(rows);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Không đọc được tệp nhập.');
    } finally {
      setIsParsing(false);
    }
  };

  const validCount =
    previewRows?.filter((r) => r.status === 'VALID').length ?? 0;

  return (
    <Card>
      <CardHeader className="border-b border-slate-100">
        <h3 className="text-base font-bold text-navy-900">
          Nhập danh sách cử tri (CSV UTF-8 hoặc Excel)
        </h3>
        <p className="text-xs text-slate-500">
          Hệ thống kiểm tra trùng mã sinh viên và đơn vị trước khi xác nhận nhập.
        </p>
      </CardHeader>
      <CardContent className="pt-4">
        {disabled ? (
          <p className="rounded-lg bg-slate-100 p-3 text-sm text-slate-600">
            Cuộc bầu cử đã khóa cấu hình. Mọi bổ sung cử tri sau khi chốt phải
            thực hiện qua quy trình điều chỉnh có phê duyệt.
          </p>
        ) : (
          <div className="space-y-4">
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-6 text-center hover:border-navy-600 hover:bg-navy-50/40">
              <UploadCloud className="h-8 w-8 text-navy-700" />
              <span className="mt-2 text-sm font-semibold text-navy-900">
                {fileName ? `Đã chọn: ${fileName}` : 'Chọn tệp CSV UTF-8 hoặc Excel (.xlsx)'}
              </span>
              <span className="mt-1 text-xs text-slate-500">
                Cột bắt buộc: ma_sv, ho_ten, lop_don_vi
              </span>
              <input
                type="file"
                accept=".csv,.xlsx"
                onChange={(e) => void handleFileChange(e)}
                className="hidden"
              />
            </label>

            {isParsing && <p>Đang đọc tệp…</p>}
            {error && <p role="alert" className="text-red-700">{error}</p>}
            {previewRows && (
              <div className="space-y-3">
                <div className="overflow-x-auto rounded-lg border border-slate-200">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600">
                      <tr>
                        <th className="px-3 py-2">Dòng</th>
                        <th className="px-3 py-2">Mã SV</th>
                        <th className="px-3 py-2">Họ tên</th>
                        <th className="px-3 py-2">Đơn vị</th>
                        <th className="px-3 py-2">Trạng thái</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {previewRows.map((row) => (
                        <tr key={row.rowNumber}>
                          <td className="px-3 py-2 font-mono">{row.rowNumber}</td>
                          <td className="px-3 py-2 font-mono font-medium">
                            {row.studentCode}
                          </td>
                          <td className="px-3 py-2">{row.fullName}</td>
                          <td className="px-3 py-2">{row.unitName}</td>
                          <td className="px-3 py-2">
                            {row.status === 'VALID' ? (
                              <span className="inline-flex items-center gap-1 text-teal-700">
                                <CheckCircle2 className="h-3.5 w-3.5" /> Hợp lệ
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-red-700">
                                <AlertCircle className="h-3.5 w-3.5" />{' '}
                                {row.errorMessage}
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs text-slate-600">
                    Hợp lệ: <strong>{validCount}</strong> / {previewRows.length} dòng
                  </span>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setPreviewRows(null);
                        setFileName(null);
                      }}
                    >
                      Hủy tệp
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      disabled={validCount === 0 || isConfirming}
                      onClick={async () => {
                        try {
                          await onConfirmImport(previewRows);
                          setPreviewRows(null);
                          setFileName(null);
                          setError(null);
                        } catch (failure) {
                          setError(failure instanceof Error ? failure.message : 'Không nhập được danh sách.');
                        }
                      }}
                    >
                      {isConfirming
                        ? 'Đang nhập...'
                        : `Xác nhận nhập ${validCount} cử tri`}
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
