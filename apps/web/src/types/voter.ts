import type { ElectionState } from './ui';

export interface VoterElectionItem {
  id: string;
  code: string;
  title: string;
  state: ElectionState;
  openAt: string;
  closeAt: string;
  isEligible: boolean;
  credentialIssued: boolean;
  isWithinVotingWindow?: boolean;
}

export interface BallotCandidateOption {
  id: string;
  fullName: string;
  unitName: string;
  bioSummary: string;
}

export interface BallotContestDefinition {
  id: string;
  title: string;
  seats: number;
  minSelections: number;
  maxSelections: number;
  candidates: BallotCandidateOption[];
}

export interface BallotDefinition {
  electionId: string;
  electionTitle: string;
  electionCode: string;
  contests: BallotContestDefinition[];
}

export interface VoteReceipt {
  electionId: string;
  electionCode: string;
  electionTitle: string;
  receiptHash: string;
  receivedBucket: string;
  systemSignature: string;
}
