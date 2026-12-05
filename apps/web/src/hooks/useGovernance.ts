import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { governanceService } from '../services/governance.service';

export function useApprovalsQuery() {
  return useQuery({
    queryKey: ['governance', 'approvals'],
    queryFn: governanceService.listApprovals,
  });
}

export function useDecideApprovalMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ electionId, approvalId, decision, reason }: {
      electionId: string;
      approvalId: string;
      decision: 'APPROVED' | 'REJECTED';
      reason: string;
    }) => governanceService.decideApproval(electionId, approvalId, decision, reason),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['governance'] });
      void qc.invalidateQueries({ queryKey: ['elections'] });
    },
  });
}

export function useTallyReconciliationQuery(electionId: string) {
  return useQuery({
    queryKey: ['governance', 'reconciliation', electionId],
    queryFn: () => governanceService.getTallyReconciliation(electionId),
    enabled: Boolean(electionId),
    refetchInterval: 5000,
  });
}

export function useWorkflowApprovalMutation(electionId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (type: 'TALLY_START' | 'PUBLISH') => governanceService.requestWorkflowApproval(electionId, type),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['governance'] });
    },
  });
}

export function useElectionResultsQuery(electionId: string, preliminary: boolean) {
  return useQuery({
    queryKey: ['governance', 'results', electionId, preliminary],
    queryFn: () => governanceService.getElectionResults(electionId, preliminary),
    enabled: Boolean(electionId),
  });
}

export function useAuditLogsQuery(eventType: string, electionId?: string) {
  return useQuery({
    queryKey: ['governance', 'audit-logs', eventType, electionId],
    enabled: electionId !== '',
    queryFn: () => governanceService.listAuditLogs(eventType, electionId),
  });
}

export function useVerifyAuditChainMutation(electionId?: string) {
  return useMutation({
    mutationFn: () => governanceService.verifyAuditChain(electionId),
  });
}
