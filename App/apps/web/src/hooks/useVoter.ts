import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from './useAuth';
import { voterService } from '../services/voter.service';

export function useMyElectionsQuery() {
  return useQuery({
    queryKey: ['voter', 'elections'],
    queryFn: () => voterService.listMyElections(),
  });
}

export function useBallotDefinitionQuery(electionId: string | undefined) {
  return useQuery({
    queryKey: ['voter', 'ballot-definition', electionId],
    enabled: Boolean(electionId),
    queryFn: () => voterService.getBallotDefinition(electionId!),
  });
}

export function useMyReceiptsQuery() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['voter', 'receipts'],
    queryFn: () => voterService.listReceipts(user!.id),
    enabled: Boolean(user),
  });
}

export function useCastBallotMutation() {
  const { user } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      electionId,
      selectionsByContest,
      onProgress,
    }: {
      electionId: string;
      selectionsByContest: Record<string, string[]>;
      onProgress?: (stepText: string) => void;
    }) =>
      voterService.castBallot(user!.id, electionId, selectionsByContest, onProgress),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['voter', 'elections'] });
      void qc.invalidateQueries({ queryKey: ['voter', 'receipts'] });
    },
  });
}
