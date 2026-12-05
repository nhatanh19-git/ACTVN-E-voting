export type ApprovalTypeCode =
  | 'LOCK_CONFIG'
  | 'TALLY_START'
  | 'PUBLISH'
  | 'EXTEND';

export type ApprovalStatusCode = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface ApprovalRequestItem {
  electionId: string;
  id: string;
  electionCode: string;
  electionTitle: string;
  approvalType: ApprovalTypeCode;
  status: ApprovalStatusCode;
  requestedByName: string;
  requestedAt: string;
  payloadHash: string;
  reason?: string;
}

export interface TallyReconciliation {
  credentialsIssued: number;
  ballotsCast: number;
  merkleRoot: string;
  state: 'CLOSED' | 'PENDING_PUBLISH' | 'PUBLISHED';
  pendingApproval: 'TALLY_START' | 'PUBLISH' | null;
}

export interface CandidateResultRow {
  id: string;
  fullName: string;
  unitName: string;
  voteCount: number;
  percentage: number;
  outcome: 'ELECTED' | 'NOT_ELECTED' | 'NEEDS_DECISION';
}

export interface ContestResultSummary {
  contestId: string;
  contestTitle: string;
  validBallots: number;
  undervotes: number;
  overvotes: number;
  candidates: CandidateResultRow[];
}

export interface ElectionResultsData {
  electionId: string;
  electionCode: string;
  electionTitle: string;
  turnoutText: string;
  resultHash: string;
  contests: ContestResultSummary[];
}

export interface AuditLogEntry {
  seq: number;
  electionCode: string;
  eventType: string;
  actorLabel: string;
  targetLabel: string;
  prevHash: string;
  recordHash: string;
  createdAt: string;
}
