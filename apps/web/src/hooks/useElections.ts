import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { electionService } from '../services/election.service';
import type {
  CreateElectionInput,
  UpdateElectionConfigInput,
} from '../types/election';

export const ELECTIONS_QUERY_KEY = ['elections'] as const;

export function useElectionsQuery() {
  return useQuery({
    queryKey: ELECTIONS_QUERY_KEY,
    queryFn: () => electionService.listElections(),
  });
}

export function useCreateElectionMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateElectionInput) =>
      electionService.createElection(input),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ELECTIONS_QUERY_KEY });
    },
  });
}

export function useUpdateElectionConfigMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateElectionConfigInput) =>
      electionService.updateConfig(input),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ELECTIONS_QUERY_KEY });
    },
  });
}

export function useRequestLockConfigMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (electionId: string) =>
      electionService.requestLockConfig(electionId),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ELECTIONS_QUERY_KEY });
    },
  });
}

export function useTransitionElectionMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      electionId,
      targetState,
    }: {
      electionId: string;
      targetState: 'OPEN' | 'CLOSED';
    }) => electionService.transitionState(electionId, targetState),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ELECTIONS_QUERY_KEY });
    },
  });
}
