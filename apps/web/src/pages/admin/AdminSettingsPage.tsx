import { useEffect, useState, type FormEvent } from 'react';
import { DatabaseBackup, Save, Shield } from 'lucide-react';
import { PortalShellLayout } from '../../layouts/PortalShellLayout';
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  ConfirmActionModal,
  Input,
  StateWrapper,
} from '../../components/ui';
import { useAuth } from '../../hooks/useAuth';
import {
  useBackupsQuery,
  useSystemConfigQuery,
  useTriggerBackupMutation,
  useUpdateSystemConfigMutation,
} from '../../hooks/useAdmin';

export function AdminSettingsPage() {
  const { user } = useAuth();
  const configQuery = useSystemConfigQuery();
  const backupsQuery = useBackupsQuery();
  const updateConfigMutation = useUpdateSystemConfigMutation();
  const triggerBackupMutation = useTriggerBackupMutation();

  const [sessionTimeoutMinutes, setSessionTimeoutMinutes] = useState(15);
  const [timeBucketMinutes, setTimeBucketMinutes] = useState(15);
  const [maxConcurrentSessions, setMaxConcurrentSessions] = useState(500);
  const [backupModalOpen, setBackupModalOpen] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!configQuery.data) return;
    setSessionTimeoutMinutes(configQuery.data.sessionTimeoutMinutes);
    setTimeBucketMinutes(configQuery.data.timeBucketMinutes);
    setMaxConcurrentSessions(configQuery.data.maxConcurrentSessions);
  }, [configQuery.data]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await updateConfigMutation.mutateAsync({ sessionTimeoutMinutes, timeBucketMinutes, maxConcurrentSessions });
      setSuccessMsg('Đã cập nhật cấu hình hệ thống.');
    } catch {
      setSuccessMsg(null);
    }
  };

  const backups = backupsQuery.data ?? [];

  return (
    <PortalShellLayout
      role="SYSTEM_ADMIN"
      userName={user?.fullName ?? 'Admin'}
      pageTitle="Cấu hình hệ thống và sao lưu"
    >
      <StateWrapper
        isLoading={configQuery.isLoading || backupsQuery.isLoading}
        error={
          configQuery.error?.message ?? backupsQuery.error?.message
        }
        successMessage={successMsg}
      >
        <div className="space-y-6">
          <Card>
            <CardHeader className="border-b border-slate-100">
              <h2 className="text-base font-bold text-navy-900">
                Tham số vận hành chung
              </h2>
              <p className="text-xs text-slate-500">
                Thời lượng phiên áp dụng khi đăng nhập mới. Khoảng làm tròn áp dụng cho các lượt cấp chứng thực và nhận phiếu tiếp theo.
              </p>
            </CardHeader>
            <CardContent className="pt-5">
              <form onSubmit={handleSave} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Hết hạn phiên (phút)
                    </label>
                    <Input
                      type="number"
                      min={5}
                      max={120}
                      value={sessionTimeoutMinutes}
                      onChange={(e) =>
                        setSessionTimeoutMinutes(Number(e.target.value))
                      }
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Khoảng làm tròn thời gian (phút)
                    </label>
                    <Input
                      type="number"
                      min={5}
                      max={60}
                      value={timeBucketMinutes}
                      onChange={(e) =>
                        setTimeBucketMinutes(Number(e.target.value))
                      }
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Ngưỡng phiên đồng thời
                    </label>
                    <Input
                      type="number"
                      min={100}
                      max={5000}
                      value={maxConcurrentSessions}
                      onChange={(e) =>
                        setMaxConcurrentSessions(Number(e.target.value))
                      }
                      className="mt-1"
                    />
                  </div>
                </div>

                {updateConfigMutation.error && (
                  <p role="alert" className="text-red-700">{updateConfigMutation.error.message}</p>
                )}

                <div className="flex justify-end">
                  <Button
                    type="submit"
                    disabled={updateConfigMutation.isPending}
                  >
                    <Save className="h-4 w-4" />
                    {updateConfigMutation.isPending
                      ? 'Đang lưu...'
                      : 'Lưu cấu hình'}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-col justify-between gap-3 border-b border-slate-100 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-base font-bold text-navy-900">
                  Sao lưu Cơ sở dữ liệu (Mã hóa)
                </h2>
                <p className="text-xs text-slate-500">
                  Dùng khóa sao lưu trong cấu hình máy chủ để giải mã tệp đã tải.
                </p>
              </div>
              <Button
                variant="gold"
                size="sm"
                onClick={() => setBackupModalOpen(true)}
              >
                <DatabaseBackup className="h-4 w-4" />
                Tạo sao lưu ngay
              </Button>
            </CardHeader>
            <CardContent className="pt-4">
              {!backups.length && <p className="pb-4 text-sm text-slate-600">Chưa có bản sao lưu.</p>}
              <div className="divide-y divide-slate-100">
                {backups.map((b) => (
                  <div
                    key={b.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
                  >
                    <div className="flex items-center gap-2.5">
                      <Shield className="h-4 w-4 text-teal-700" />
                      <span className="font-mono text-xs font-medium text-navy-900">
                        {b.id}
                      </span>
                      <span className="text-xs text-slate-500">
                        {new Date(b.createdAt).toLocaleString('vi-VN')}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 text-xs">
                      <span className="font-mono text-slate-600">
                        {b.sizeLabel}
                      </span>
                      <span className="rounded-full bg-teal-50 px-2.5 py-0.5 font-medium text-teal-800">
                        Mã hóa · Hoàn tất
                      </span>
                      <a className="font-semibold underline" href={`/api/v1/settings/backups/${encodeURIComponent(b.id)}`}>Tải tệp</a>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </StateWrapper>

      <ConfirmActionModal
        open={backupModalOpen}
        title="Xác nhận tạo bản sao lưu mã hóa"
        description="Hệ thống sẽ tạo bản chụp cơ sở dữ liệu được mã hóa và ghi nhận sự kiện BACKUP_DONE vào nhật ký kiểm toán."
        confirmLabel="Thực hiện sao lưu"
        isSubmitting={triggerBackupMutation.isPending}
        onConfirm={async () => {
          await triggerBackupMutation.mutateAsync();
          setBackupModalOpen(false);
          setSuccessMsg('Đã hoàn tất tạo bản sao lưu mã hóa mới.');
        }}
        onCancel={() => setBackupModalOpen(false)}
      />
    </PortalShellLayout>
  );
}
