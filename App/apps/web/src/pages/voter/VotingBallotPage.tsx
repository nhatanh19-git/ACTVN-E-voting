import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Check, ShieldCheck } from 'lucide-react';
import { VoterBallotLayout } from '../../layouts/VoterBallotLayout';
import {
  Button,
  ConfirmActionModal,
  CryptoProgressOverlay,
  StateWrapper,
} from '../../components/ui';
import { useAuth } from '../../hooks/useAuth';
import {
  useBallotDefinitionQuery,
  useCastBallotMutation,
} from '../../hooks/useVoter';
import type { BallotCandidateOption } from '../../types/voter';

function shuffleClientSide<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function VotingBallotPage() {
  const { electionId = '' } = useParams<{ electionId: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();

  const ballotQuery = useBallotDefinitionQuery(electionId);
  const castMutation = useCastBallotMutation();
  const hasPendingBallot = Boolean(user && sessionStorage.getItem(`actvn_pending:${user.id}:${electionId}`));

  const [selections, setSelections] = useState<Record<string, string[]>>({});
  const [step, setStep] = useState<'SELECT' | 'REVIEW'>('SELECT');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [cryptoStep, setCryptoStep] = useState<string | null>(null);

  // Xáo trộn thứ tự ứng viên ngay tại trình duyệt (máy chủ không biết thứ tự này)
  const shuffledContests = useMemo(() => {
    if (!ballotQuery.data) return [];
    return ballotQuery.data.contests.map((ct) => ({
      ...ct,
      candidates: shuffleClientSide<BallotCandidateOption>(ct.candidates),
    }));
  }, [ballotQuery.data]);

  const toggleCandidate = (
    contestId: string,
    candidateId: string,
    maxSelections: number,
  ) => {
    setSelections((prev) => {
      const current = prev[contestId] ?? [];
      if (current.includes(candidateId)) {
        return {
          ...prev,
          [contestId]: current.filter((id) => id !== candidateId),
        };
      }
      if (current.length >= maxSelections) return prev;
      return { ...prev, [contestId]: [...current, candidateId] };
    });
  };

  const handleConfirmCast = async () => {
    setConfirmOpen(false);
    try {
      await castMutation.mutateAsync({
        electionId,
        selectionsByContest: Object.fromEntries(shuffledContests.map((contest) => [contest.id, selections[contest.id] ?? []])),
        onProgress: (msg) => setCryptoStep(msg),
      });
      setCryptoStep(null);
      navigate('/voter/receipt', { replace: true });
    } catch {
      setCryptoStep(null);
    }
  };

  const invalidSelections = shuffledContests.some((contest) => {
    const count = selections[contest.id]?.length ?? 0;
    return count > 0 && count < contest.minSelections;
  });
  const primaryContest = shuffledContests[0];
  const primarySelectedCount = primaryContest
    ? (selections[primaryContest.id]?.length ?? 0)
    : 0;

  return (
    <VoterBallotLayout
      studentName={user?.fullName ?? 'Sinh viên'}
      unitName={user?.unitName ?? ''}
    >
      <StateWrapper
        isLoading={ballotQuery.isLoading}
        error={
          ballotQuery.error instanceof Error
            ? ballotQuery.error.message
            : null
        }
        isEmpty={shuffledContests.length === 0}
        emptyTitle="Chưa có dữ liệu lá phiếu"
        onRetry={() => void ballotQuery.refetch()}
      >
        {ballotQuery.data && (
          <>
            {castMutation.error && <p role="alert" className="mb-3 text-red-700">{castMutation.error.message}</p>}
            <div className="mb-6 rounded-xl border border-navy-200 bg-navy-50 p-4">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-navy-700">
                <ShieldCheck className="h-4 w-4 text-gold-600" />
                Bước{' '}
                {step === 'SELECT'
                  ? '1 / 2: Chọn lựa chọn'
                  : '2 / 2: Xem lại & Nộp phiếu'}
              </div>
              <h1 className="mt-1 text-lg font-bold text-navy-900">
                {ballotQuery.data.electionTitle}
              </h1>
              <p className="mt-1 text-xs text-slate-600">
                Thứ tự ứng viên được xáo trộn ngẫu nhiên trên thiết bị của bạn.
              </p>
            </div>

            {hasPendingBallot ? (
              <div className="space-y-4 rounded-xl border bg-white p-5">
                <p>Trình duyệt còn giữ lá phiếu bạn đã xác nhận. Bạn có thể gửi lại để nhận biên nhận.</p>
                <Button disabled={castMutation.isPending} onClick={() => void handleConfirmCast()}>Gửi lại phiếu</Button>
              </div>
            ) : step === 'SELECT' ? (
              <div className="space-y-6 pb-24">
                {shuffledContests.map((ct) => {
                  const picked = selections[ct.id] ?? [];
                  return (
                    <section key={ct.id} className="space-y-3">
                      <div className="flex items-center justify-between">
                        <h2 className="text-base font-bold text-navy-900">
                          {ct.title}
                        </h2>
                        <span className="text-xs font-medium text-slate-500">
                          Chọn {ct.minSelections}–{ct.maxSelections} (đã chọn {picked.length})
                        </span>
                      </div>

                      {ct.candidates.map((cand) => {
                        const isPicked = picked.includes(cand.id);
                        return (
                          <button
                            key={cand.id}
                            type="button"
                            onClick={() =>
                              toggleCandidate(ct.id, cand.id, ct.maxSelections)
                            }
                            className={`flex min-h-[72px] w-full items-center justify-between rounded-xl border p-4 text-left transition ${
                              isPicked
                                ? 'border-navy-700 bg-navy-50 ring-2 ring-navy-700/20'
                                : 'border-slate-200 bg-white hover:border-slate-300'
                            }`}
                          >
                            <div className="pr-3">
                              <p className="font-semibold text-navy-900">
                                {cand.fullName}
                              </p>
                              <p className="text-xs font-medium text-navy-700">
                                {cand.unitName}
                              </p>
                              <p className="mt-1 text-xs text-slate-500">
                                {cand.bioSummary}
                              </p>
                            </div>
                            <div
                              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border ${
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
                    </section>
                  );
                })}

                {primaryContest && (
                  <div className="fixed bottom-14 left-0 right-0 z-20 border-t border-slate-200 bg-white p-3 sm:static sm:mt-6 sm:rounded-xl sm:border">
                    <div className="mx-auto flex max-w-3xl items-center justify-between gap-3">
                      <span className="text-sm text-slate-700">
                        Đã chọn:{' '}
                        <strong className="text-navy-900">
                          {primarySelectedCount} / {primaryContest.maxSelections}
                        </strong>
                      </span>
                      <Button disabled={invalidSelections} onClick={() => setStep('REVIEW')}>
                        Xem lại phiếu
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6">
                <h2 className="text-base font-bold text-navy-900">
                  Xác nhận lựa chọn của bạn
                </h2>
                {shuffledContests.map((ct) => {
                  const pickedIds = selections[ct.id] ?? [];
                  const pickedCands = ct.candidates.filter((c) =>
                    pickedIds.includes(c.id),
                  );
                  return (
                    <div key={ct.id} className="space-y-2">
                      <p className="text-xs font-semibold uppercase text-slate-500">
                        {ct.title}
                      </p>
                      {pickedCands.length === 0 ? (
                        <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                          Phiếu trắng (không chọn ứng viên nào ở hạng mục này).
                        </p>
                      ) : (
                        <ul className="space-y-2">
                          {pickedCands.map((c) => (
                            <li
                              key={c.id}
                              className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-medium text-navy-900"
                            >
                              {c.fullName}{' '}
                              <span className="text-xs text-slate-500">
                                ({c.unitName})
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  );
                })}

                <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end">
                  <Button variant="outline" onClick={() => setStep('SELECT')}>
                    Quay lại sửa
                  </Button>
                  <Button onClick={() => setConfirmOpen(true)}>
                    Nộp phiếu chính thức
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </StateWrapper>

      <ConfirmActionModal
        open={confirmOpen}
        title="Xác nhận nộp lá phiếu"
        description="Hệ thống sẽ đưa lá phiếu vào hòm phiếu và cấp biên nhận. Bạn không thể sửa hoặc rút lại sau khi nộp."
        confirmLabel="Xác nhận nộp phiếu"
        onConfirm={() => void handleConfirmCast()}
        onCancel={() => setConfirmOpen(false)}
      />

      <CryptoProgressOverlay
        open={Boolean(cryptoStep)}
        stepText={cryptoStep ?? ''}
      />
    </VoterBallotLayout>
  );
}
