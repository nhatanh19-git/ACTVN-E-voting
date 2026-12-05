import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { candidateVoterService } from '../services/candidateVoter.service';
import type {
  CreateCandidateInput,
  VoterImportRow,
} from '../types/candidateVoter';

export function useCandidatesQuery(electionId: string | null) {
  return useQuery({
    queryKey: ['candidates', electionId],
    enabled: Boolean(electionId),
    queryFn: () => candidateVoterService.listCandidates(electionId!),
  });
}

export function useAddCandidateMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateCandidateInput) =>
      candidateVoterService.addCandidate(input),
    onSuccess: (_data, vars) => {
      void qc.invalidateQueries({ queryKey: ['candidates', vars.electionId] });
    },
  });
}

export function useRemoveCandidateMutation(electionId: string | null) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (candidateId: string) =>
      candidateVoterService.removeCandidate(candidateId, electionId ?? undefined),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['candidates', electionId] });
    },
  });
}

export function useVotersQuery(electionId: string | null, search: string) {
  return useQuery({
    queryKey: ['voters', electionId, search],
    enabled: Boolean(electionId),
    queryFn: () => candidateVoterService.listVoters(electionId!, search),
  });
}

export function useUnitSummaryQuery(electionId: string | null) {
  return useQuery({
    queryKey: ['voter-unit-summary', electionId],
    enabled: Boolean(electionId),
    queryFn: () => candidateVoterService.getUnitSummary(electionId!),
  });
}

export function useConfirmVoterImportMutation(electionId: string | null) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (rows: VoterImportRow[]) =>
      candidateVoterService.confirmImport(electionId!, rows),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['voters', electionId] });
      void qc.invalidateQueries({
        queryKey: ['voter-unit-summary', electionId],
      });
    },
  });
}
